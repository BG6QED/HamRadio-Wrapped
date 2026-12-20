import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent as ReactTouchEvent } from 'react';
import JSZip from 'jszip';
import { useT } from '../hooks/useT';
import { useAppStore } from '../store/appStore';
import { WORLD, type RenderAssets, type SceneId } from '../render/core';
import { findSceneIndex, renderStage, renderTransitionStage, REST_PROGRESS, totalDuration } from '../render/pipeline';
import { buildScenes, sceneLabel } from '../render/registry';
import {
  ExportError,
  exportFileName,
  recordStageVideo,
  renderPngBlob,
  type ExportBase,
} from '../lib/exporter';
import { downloadBlob } from '../lib/download';
import { buildShareText, formatClock } from '../lib/format';
import { shouldSuggestPreviousYear } from '../lib/stats';
import { copyImageToClipboard, copyToClipboard, openHamMoeComposer, openReservedComposer, reserveShareTab } from '../lib/share';
import { blobToDataUrl, isWeChatBrowser } from '../lib/wechat';
import type { Orientation } from '../types';
import { Icon } from './icons';
import { ImageSaveSheet } from './ImageSaveSheet';
import { Select } from './Select';

interface ExportTask {
  kind: 'png' | 'video' | 'cards';
  percent: number;
  remainingSec: number;
  durationSec: number;
}

interface SaveSheetState {
  url: string;
  name: string;
  gallery: { index: number; total: number; orientation: Orientation } | null;
}

/** Base progress so every scene reads at rest; scrolling animates the rest. */

export function WrappedPlayer() {
  const { t } = useT();
  const data = useAppStore((s) => s.data);
  const years = useAppStore((s) => s.years);
  const awards = useAppStore((s) => s.awards);
  const displayTz = useAppStore((s) => s.displayTz);
  const orientation = useAppStore((s) => s.orientation);
  const lang = useAppStore((s) => s.lang);
  const wrappedWindow = useAppStore((s) => s.wrappedWindow);
  const selectedYear = useAppStore((s) => s.selectedYear);
  const pendingSceneId = useAppStore((s) => s.pendingSceneId);
  const navigate = useAppStore((s) => s.navigate);
  const selectYear = useAppStore((s) => s.selectYear);
  const backToYear = useAppStore((s) => s.backToYear);
  const setDisplayTz = useAppStore((s) => s.setDisplayTz);
  const setLocalYearBucket = useAppStore((s) => s.setLocalYearBucket);
  const setOrientation = useAppStore((s) => s.setOrientation);
  const setLang = useAppStore((s) => s.setLang);
  const openAwardsDialog = useAppStore((s) => s.openAwardsDialog);
  const consumePendingScene = useAppStore((s) => s.consumePendingScene);
  const notify = useAppStore((s) => s.notify);
  const localYearBucket = useAppStore((s) => s.localYearBucket);

  const anchorYear = data?.window.anchorYear ?? new Date().getFullYear();
  const assets = useMemo<RenderAssets>(
    () => ({
      world: WORLD,
      awardImages: awards.filter((a) => a.year === undefined || a.year === anchorYear),
    }),
    [awards, anchorYear],
  );
  const scenes = useMemo(() => (data ? buildScenes(data, assets) : []), [data, assets]);
  const total = useMemo(() => totalDuration(scenes), [scenes]);

  const storyRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const hintRef = useRef<HTMLDivElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef(0);
  const scrollShownRef = useRef<number | null>(null);
  const indexRef = useRef(0);
  const exportingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const longPressTimerRef = useRef(0);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);

  const [uiIndex, setUiIndex] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportOrientation, setExportOrientation] = useState<Orientation>(orientation);
  const [exportHideQr, setExportHideQr] = useState(false);
  const [exportTask, setExportTask] = useState<ExportTask | null>(null);
  const [saveSheet, setSaveSheet] = useState<SaveSheetState | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  // Bottom overlays are transient: the long-press hint only introduces itself
  // once on entry, and the scroll cue retires on its own.
  const [pressHintShown, setPressHintShown] = useState(true);
  const [hintExpired, setHintExpired] = useState(false);

  // CSS canvas resolution: crisp on desktop, light enough for two-scene crossfades.
  const canvasScale = useMemo(() => {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    return Math.min(1.25, Math.max(1, dpr));
  }, []);

  const stepHeight = () => window.innerHeight || document.documentElement.clientHeight || 1;

  const ANIM_SPAN = 0.32;

  const readScrollPos = useCallback((scrollTop?: number) => {
    const story = storyRef.current;
    const h = stepHeight();
    if (!story) return { pos: 0, index: 0, progress: 0, blend: null as null | { from: number; fromP: number; to: number; toP: number; mix: number } };
    const realY = scrollTop ?? scrollShownRef.current ?? window.scrollY;
    const y = Math.max(0, realY - story.offsetTop);
    const totalSteps = scenes.length;
    const pos = Math.min(totalSteps, Math.max(0, y / h));
    let idx = Math.floor(pos);
    let frac = pos - idx;
    if (idx >= totalSteps) {
      idx = Math.max(0, totalSteps - 1);
      frac = 1;
    }
    const progressOf = (f: number) => Math.max(0, Math.min(1, REST_PROGRESS + (1 - REST_PROGRESS) * Math.min(1, f / ANIM_SPAN)));
    if (idx < totalSteps - 1 && frac > ANIM_SPAN) {
      const raw = (frac - ANIM_SPAN) / (1 - ANIM_SPAN);
      const mix = raw * raw * (3 - 2 * raw);
      return {
        pos,
        index: mix >= 0.5 ? idx + 1 : idx,
        progress: mix >= 0.5 ? REST_PROGRESS : 1,
        blend: { from: idx, fromP: 1, to: idx + 1, toP: REST_PROGRESS, mix },
      };
    }
    return { pos, index: idx, progress: progressOf(frac), blend: null };
  }, [scenes.length]);

  const paintFromScroll = useCallback((scrollTop?: number) => {
    if (!data || !scenes.length) return;
    const canvas = canvasRef.current;
    const story = storyRef.current;
    if (!canvas || !story) return;
    const frame = readScrollPos(scrollTop);
    const makeState = (sceneIndex: number, progress: number) => ({
      data,
      scenes,
      assets,
      lang,
      tzMode: displayTz,
      orientation,
      sceneIndex,
      progress,
    });

    if (frame.blend) {
      renderTransitionStage(
        canvas,
        makeState(frame.blend.from, frame.blend.fromP),
        makeState(frame.blend.to, frame.blend.toP),
        frame.blend.mix,
        canvasScale,
      );
    } else {
      renderStage(canvas, makeState(frame.index, frame.progress), canvasScale);
    }

    if (progressRef.current) {
      const frac = Math.max(0, Math.min(1, frame.pos / scenes.length));
      progressRef.current.style.transform = `scaleX(${frac})`;
    }
    if (indexRef.current !== frame.index) {
      indexRef.current = frame.index;
      setUiIndex(frame.index);
    }
    if (hintRef.current) {
      hintRef.current.classList.toggle(
        'is-hidden',
        hintExpired || window.scrollY - story.offsetTop > 40,
      );
    }
  }, [data, scenes, assets, lang, displayTz, orientation, canvasScale, readScrollPos, hintExpired]);

  // Transient bottom overlays: the long-press hint retires shortly after entry
  // and the scroll cue does not linger either.
  useEffect(() => {
    const press = window.setTimeout(() => setPressHintShown(false), 2000);
    const hint = window.setTimeout(() => setHintExpired(true), 7000);
    return () => {
      window.clearTimeout(press);
      window.clearTimeout(hint);
    };
  }, []);

  // Wheel steps are eased into the canvas: the displayed scroll position
  // chases the real one every frame with an exponential curve, so transitions
  // glide slowly through the scroll instead of jumping notch by notch.
  useEffect(() => {
    const tick = () => {
      rafRef.current = 0;
      const target = window.scrollY;
      let shown = scrollShownRef.current;
      if (shown === null) {
        scrollShownRef.current = target;
        paintFromScroll(target);
        return;
      }
      const diff = target - shown;
      if (Math.abs(diff) < 0.4) {
        scrollShownRef.current = target;
        paintFromScroll(target);
        return;
      }
      shown += diff * 0.095;
      scrollShownRef.current = shown;
      paintFromScroll(shown);
      rafRef.current = requestAnimationFrame(tick);
    };
    const onScroll = () => {
      if (scrollShownRef.current === null) scrollShownRef.current = window.scrollY;
      if (!rafRef.current) rafRef.current = requestAnimationFrame(tick);
    };
    const onResize = () => {
      scrollShownRef.current = window.scrollY;
      paintFromScroll(window.scrollY);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [paintFromScroll]);

  // Repaint immediately whenever the data / language / view changes.
  useEffect(() => {
    scrollShownRef.current = window.scrollY;
    paintFromScroll(window.scrollY);
  }, [paintFromScroll]);

  // Enter at the first scene.
  useEffect(() => {
    window.scrollTo(0, 0);
    scrollShownRef.current = 0;
  }, []);

  const scrollToScene = useCallback(
    (index: number, behavior: ScrollBehavior = 'auto') => {
      const story = storyRef.current;
      if (!story || !scenes.length) return;
      const i = Math.max(0, Math.min(scenes.length - 1, index));
      window.scrollTo({ top: story.offsetTop + i * stepHeight(), behavior });
    },
    [scenes.length],
  );

  // Jump to a specific scene after awards are updated.
  useEffect(() => {
    if (!pendingSceneId || !scenes.length) return;
    const idx = findSceneIndex(scenes, pendingSceneId as SceneId);
    if (idx === -1) {
      notify('info', 'player.noAwards');
    } else {
      scrollToScene(idx);
    }
    consumePendingScene();
  }, [pendingSceneId, scenes, scrollToScene, consumePendingScene, notify]);

  // Keyboard: scroll-like navigation.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (useAppStore.getState().awardsDialogOpen || exportOpen || useAppStore.getState().notice) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName || '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      const cur = readScrollPos().index;
      if (
        e.key === 'ArrowRight' ||
        e.key === 'ArrowDown' ||
        e.key === 'PageDown' ||
        (e.key === ' ' && tag !== 'BUTTON' && tag !== 'A')
      ) {
        e.preventDefault();
        if (cur < scenes.length - 1) scrollToScene(cur + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        scrollToScene(Math.max(0, cur - 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        scrollToScene(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        scrollToScene(scenes.length - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exportOpen, readScrollPos, scenes.length, scrollToScene]);

  // Compact "more" menu replaces the controls hidden from narrow top bars.
  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: PointerEvent) => {
      if (moreRef.current && e.target instanceof Node && moreRef.current.contains(e.target)) return;
      setMoreOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [moreOpen]);

  // Escape closes the export dialog.
  useEffect(() => {
    if (!exportOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exportOpen]);

  // Derived values.
  const shareText = useMemo(() => (data ? buildShareText(data, lang) : ''), [data, lang]);
  const outroIndex = useMemo(() => findSceneIndex(scenes, 'outro'), [scenes]);
  const isCustom = wrappedWindow?.kind === 'custom';
  const showPrevYearHint = !isCustom && shouldSuggestPreviousYear(years, selectedYear);

  // ---------- Export pipeline (separate from the scroll experience) ----------
  const makeExportBase = (orient: Orientation, hideQr = false): ExportBase | null => {
    if (!data) return null;
    return { data, scenes, assets, lang, tzMode: displayTz, orientation: orient, hideQr };
  };
  /** Base for everything launched from the export dialog: honours the QR option. */
  const makeDialogBase = (orient: Orientation): ExportBase | null => makeExportBase(orient, exportHideQr);

  const reportExportError = (err: unknown) => {
    if (err instanceof ExportError) {
      if (err.code === 'aborted') {
        notify('info', 'player.exportCancelled');
      } else if (err.code === 'unsupported') {
        notify('error', 'player.exportUnsupported');
      } else {
        notify('error', 'player.exportFailed', { reason: err.message });
      }
    } else {
      notify('error', 'player.exportFailed', { reason: err instanceof Error ? err.message : String(err) });
    }
  };

  const closeSaveSheet = useCallback(() => {
    setSaveSheet(null);
    setSaveBusy(false);
  }, []);

  // ---------- WeChat image sheet ----------
  // MicroMessenger blocks anchor downloads, Web Share and popups, so there a
  // generated PNG is shown as an <img> the user long-presses to save/forward.
  const showImageInWeChat = async (blob: Blob, name: string): Promise<boolean> => {
    const url = await blobToDataUrl(blob);
    if (!url) return false;
    setSaveSheet({ url, name, gallery: null });
    return true;
  };

  const loadGalleryCard = async (index: number, orient: Orientation) => {
    const base = makeDialogBase(orient);
    if (!base || index < 0 || index >= scenes.length) return;
    setSaveBusy(true);
    try {
      const blob = await renderPngBlob(base, index, 0.96, 1);
      const url = await blobToDataUrl(blob);
      if (!url) throw new Error('image encoding failed');
      const suffix = index === outroIndex ? 'summary-card' : `card-${scenes[index].id}`;
      const name = exportFileName(base, suffix, 'png');
      setSaveSheet({ url, name, gallery: { index, total: scenes.length, orientation: orient } });
    } catch (err) {
      reportExportError(err);
    } finally {
      setSaveBusy(false);
    }
  };

  const openGalleryInWeChat = async (orient: Orientation) => {
    if (!data || !scenes.length || exportingRef.current) return;
    const base = makeDialogBase(orient);
    if (!base) return;
    setExportOpen(false);
    exportingRef.current = true;
    setSaveBusy(true);
    setSaveSheet({ url: '', name: '', gallery: { index: 0, total: scenes.length, orientation: orient } });
    try {
      const blob = await renderPngBlob(base, 0, 0.96, 1);
      const url = await blobToDataUrl(blob);
      if (!url) throw new Error('image encoding failed');
      const name = exportFileName(base, `card-${scenes[0].id}`, 'png');
      setSaveSheet({ url, name, gallery: { index: 0, total: scenes.length, orientation: orient } });
    } catch (err) {
      setSaveSheet(null);
      reportExportError(err);
    } finally {
      setSaveBusy(false);
      exportingRef.current = false;
    }
  };

  const galleryStep = (delta: number) => {
    if (!saveSheet?.gallery || saveBusy) return;
    const next = saveSheet.gallery.index + delta;
    if (next < 0 || next >= saveSheet.gallery.total) return;
    void loadGalleryCard(next, saveSheet.gallery.orientation);
  };

  const runPng = async (sceneIndex: number, progress: number, suffix: string, orient: Orientation) => {
    if (exportingRef.current) {
      notify('info', 'player.exportBusy');
      return;
    }
    const base = makeDialogBase(orient);
    if (!base || sceneIndex < 0) return;
    setExportOpen(false);
    exportingRef.current = true;
    setExportTask({ kind: 'png', percent: 0, remainingSec: 0, durationSec: 0 });
    try {
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
      const blob = await renderPngBlob(base, sceneIndex, progress, 1);
      const name = exportFileName(base, suffix, 'png');
      if (isWeChatBrowser() && (await showImageInWeChat(blob, name))) return;
      downloadBlob(blob, name);
      notify('success', 'player.exportPngDone', { name });
    } catch (err) {
      reportExportError(err);
    } finally {
      exportingRef.current = false;
      setExportTask(null);
    }
  };

  const runAllCards = async (orient: Orientation) => {
    if (exportingRef.current) {
      notify('info', 'player.exportBusy');
      return;
    }
    const base = makeDialogBase(orient);
    if (!base) return;
    // WeChat cannot save a ZIP; page through the cards in the image sheet.
    if (isWeChatBrowser()) {
      await openGalleryInWeChat(orient);
      return;
    }
    setExportOpen(false);
    exportingRef.current = true;
    setExportTask({ kind: 'cards', percent: 0, remainingSec: 0, durationSec: 0 });
    try {
      const zip = new JSZip();
      const totalCards = scenes.length;
      for (let i = 0; i < totalCards; i++) {
        const fileBase = { ...base };
        const blob = await renderPngBlob(fileBase, i, 0.96, 1);
        const scene = scenes[i];
        const isSummary = i === outroIndex;
        const safeName = isSummary ? 'summary-card.png' : `${scene.id}.png`;
        zip.file(safeName, blob);
        const pct = ((i + 1) / totalCards) * 100;
        setExportTask({ kind: 'cards', percent: pct, remainingSec: 0, durationSec: 0 });
        await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      }
      const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
      const name = exportFileName(base, 'cards', 'zip');
      downloadBlob(zipBlob, name);
      notify('success', 'player.exportAllPngDone', { count: totalCards, name });
    } catch (err) {
      reportExportError(err);
    } finally {
      exportingRef.current = false;
      setExportTask(null);
    }
  };

  const runVideo = async (fromIndex: number, toIndex: number, suffix: string, orient: Orientation) => {
    if (exportingRef.current) {
      notify('info', 'player.exportBusy');
      return;
    }
    const base = makeDialogBase(orient);
    if (!base) return;
    setExportOpen(false);
    exportingRef.current = true;
    const ac = new AbortController();
    abortRef.current = ac;
    const slice = scenes.slice(fromIndex, toIndex + 1);
    const sliceTotal = slice.reduce((sum, s) => sum + s.duration, 0);
    const wallStart = performance.now();
    setExportTask({ kind: 'video', percent: 0, remainingSec: 0, durationSec: sliceTotal });
    try {
      const result = await recordStageVideo(base, fromIndex, toIndex, {
        fps: 30,
        scale: 1,
        signal: ac.signal,
        onProgress: (done, frameTotal) => {
          const ratio = frameTotal > 0 ? Math.min(1, Math.max(0, done / frameTotal)) : 0;
          const wall = (performance.now() - wallStart) / 1000;
          const remainingSec = ratio > 0.03 ? Math.max(0, wall * (1 - ratio) / ratio) : 0;
          setExportTask({
            kind: 'video',
            percent: ratio * 100,
            remainingSec,
            durationSec: sliceTotal,
          });
        },
      });
      const name = exportFileName(base, suffix, result.ext);
      downloadBlob(result.blob, name);
      notify('success', 'player.exportVideoReady', { name });
    } catch (err) {
      reportExportError(err);
    } finally {
      abortRef.current = null;
      exportingRef.current = false;
      setExportTask(null);
    }
  };

  // Stop an in-flight recording if the view unmounts.
  useEffect(
    () => () => {
      window.clearTimeout(longPressTimerRef.current);
      try {
        abortRef.current?.abort();
      } catch {
        // ignore
      }
    },
    [],
  );

  // ---------- Share ----------
  const onShare = async () => {
    if (!shareText) return;
    // WeChat blocks popups, so share there is the summary card in the image
    // sheet: long-press sends the card to a friend, with the caption ready.
    if (isWeChatBrowser()) {
      const base = makeDialogBase(exportOrientation);
      if (!base || outroIndex < 0) {
        const ok = await copyToClipboard(shareText);
        if (ok) notify('success', 'player.copied');
        else notify('error', 'player.copyFailed');
        return;
      }
      try {
        setExportOpen(false);
        const blob = await renderPngBlob(base, outroIndex, 0.96, 1);
        const name = exportFileName(base, 'summary-card', 'png');
        if (await showImageInWeChat(blob, name)) {
          void copyToClipboard(shareText);
          return;
        }
      } catch {
        // fall through to the caption-only path below
      }
      const ok = await copyToClipboard(shareText);
      if (ok) notify('success', 'player.copied');
      else notify('error', 'player.copyFailed');
      return;
    }
    // Reserve the tab synchronously while the click still grants activation;
    // Safari refuses window.open() after the first await.
    const reservedTab = reserveShareTab();
    let imageCopied = false;
    let imageSaved = false;
    // Sharing from the export dialog should honour its orientation + QR choice.
    const base = makeDialogBase(exportOrientation);
    if (base && outroIndex >= 0) {
      try {
        const blob = await renderPngBlob(base, outroIndex, 0.96, 1);
        imageCopied = await copyImageToClipboard(blob);
        if (!imageCopied) {
          downloadBlob(blob, exportFileName(base, 'summary-card', 'png'));
          imageSaved = true;
        }
      } catch {
        // sharing the caption still works without the image
      }
    }
    let opened = reservedTab ? openReservedComposer(reservedTab, shareText) : false;
    if (!opened) {
      // No reserved tab (blocked) or navigation failed: try once more; this
      // also copies the caption to the clipboard as the fallback.
      opened = await openHamMoeComposer(shareText);
    }
    if (opened) {
      if (imageCopied) notify('success', 'player.shareImageCopied');
      else if (imageSaved) notify('success', 'player.shareImageSaved');
      else notify('success', 'player.shareHint');
    } else {
      notify('info', 'player.shareBlocked');
    }
  };

  const onCopy = async () => {
    if (!shareText) return;
    const ok = await copyToClipboard(shareText);
    if (ok) notify('success', 'player.copied');
    else notify('error', 'player.copyFailed');
  };

  // Touch long-press on the card: hand the current frame to the OS share sheet
  // where supported, otherwise download the full-resolution PNG. A share call
  // fired from a timer usually lacks user activation, so any non-cancel
  // rejection falls back to a plain download instead of failing outright.
  const saveOrShareCurrent = async () => {
    if (!data || !scenes.length || exportingRef.current) return;
    const frame = readScrollPos();
    const base = makeExportBase(orientation);
    if (!base) return;
    try {
      const blob = await renderPngBlob(base, frame.index, frame.progress, 1);
      const name = exportFileName(base, `current-${scenes[frame.index].id}`, 'png');
      if (isWeChatBrowser() && (await showImageInWeChat(blob, name))) return;
      const file = new File([blob], name, { type: 'image/png' });
      let canShareFiles = false;
      try {
        canShareFiles =
          typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true;
      } catch {
        canShareFiles = false;
      }
      if (canShareFiles) {
        try {
          await navigator.share({ files: [file], title: t('brand.name'), text: shareText || undefined });
          notify('success', 'player.longPressShared');
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          // NotAllowedError (expired activation) or any other share failure:
          // fall through to the download path below.
        }
      }
      downloadBlob(blob, name);
      notify('success', 'player.longPressSaved', { name });
    } catch (err) {
      notify('error', 'player.longPressFailed', {
        reason: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const cancelLongPress = () => {
    window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = 0;
    longPressStartRef.current = null;
  };

  const onCanvasTouchStart = (event: ReactTouchEvent<HTMLCanvasElement>) => {
    if (busy || event.touches.length !== 1) return;
    const touch = event.touches[0];
    longPressStartRef.current = { x: touch.clientX, y: touch.clientY };
    window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressStartRef.current = null;
      longPressTimerRef.current = 0;
      navigator.vibrate?.(12);
      setPressHintShown(false);
      void saveOrShareCurrent();
    }, 550);
  };

  const onCanvasTouchMove = (event: ReactTouchEvent<HTMLCanvasElement>) => {
    const start = longPressStartRef.current;
    if (!start || event.touches.length !== 1) return;
    const touch = event.touches[0];
    if (Math.abs(touch.clientX - start.x) > 12 || Math.abs(touch.clientY - start.y) > 12) {
      cancelLongPress();
    }
  };

  const openExportDialog = () => {
    setExportOrientation(orientation);
    setExportOpen(true);
  };

  const onYearChange = (value: string) => {
    if (value === 'custom') return;
    const y = Number(value);
    if (Number.isFinite(y)) {
      useAppStore.setState({ pendingSceneId: null });
      window.scrollTo(0, 0);
      selectYear(y);
    }
  };

  if (!data) {
    return (
      <div className="player player--empty">
        <header className="player__top">
          <div className="player__top-left">
            <a
              className="brand brand--player"
              href="#/"
              onClick={(e) => {
                e.preventDefault();
                navigate('home');
              }}
            >
              <span className="brand__mark" aria-hidden="true">
                <span className="brand__pulse" />
              </span>
              <span className="brand__text">
                <span className="brand__name">{t('brand.name')}</span>
                <span className="brand__latin">{t('brand.latin')}</span>
              </span>
            </a>
          </div>
          <div className="player__top-right">
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => navigate('home')}>
              <Icon name="arrowLeft" size={15} />
              {t('player.backHome')}
            </button>
          </div>
        </header>
        <div className="player-empty">
          <div className="player-empty__art" aria-hidden="true">
            <span className="player-empty__disc" />
            <span className="player-empty__icon"><Icon name="film" size={30} /></span>
          </div>
          <h1 className="player-empty__title">{t('player.emptyTitle')}</h1>
          <p className="player-empty__body">{t('player.emptyBody')}</p>
          <div className="player-empty__actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate('home')}>
              <Icon name="upload" size={17} />
              {t('landing.uploadCta')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const busy = exportTask !== null;
  const percent = exportTask ? Math.max(0, Math.min(100, exportTask.percent)) : 0;
  const remaining = exportTask ? Math.max(0, exportTask.remainingSec) : 0;
  const curScene = scenes[Math.min(uiIndex, scenes.length - 1)];
  const live = readScrollPos();

  return (
    <div className={`story story--${orientation} ${busy ? 'is-exporting' : ''}`} ref={storyRef}>
      <header className="story__bar">
        <div className="story__bar-left">
          <a
            className="brand brand--player"
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              navigate('home');
            }}
          >
            <span className="brand__mark" aria-hidden="true">
              <span className="brand__pulse" />
            </span>
            <span className="brand__text">
              <span className="brand__name">{t('brand.name')}</span>
              <span className="brand__latin">{t('brand.latin')}</span>
            </span>
          </a>
          {wrappedWindow && (
            <span className="pill pill--amber pill--solid story__bar-optional">
              {wrappedWindow.kind === 'year' && wrappedWindow.year ? String(wrappedWindow.year) : wrappedWindow.label}
            </span>
          )}
          <span className="pill pill--privacy story__bar-optional">
            <Icon name="shield" size={13} />
            {t('player.localFirst')}
          </span>
        </div>

        <div className="story__bar-right">
          <label className="top-select">
            <span className="sr-only">{t('inputs.selectYear')}</span>
            <Select
              className="input select select--sm"
              value={isCustom ? 'custom' : String(selectedYear ?? data.window.year ?? years[0] ?? '')}
              onChange={(v) => onYearChange(v)}
              disabled={busy}
              ariaLabel={t('inputs.selectYear')}
              options={[
                ...(isCustom ? [{ value: 'custom', label: wrappedWindow?.label || '' }] : []),
                ...years.map((y) => ({ value: String(y), label: String(y) })),
              ]}
            />
          </label>
          {showPrevYearHint && selectedYear !== null && (
            <button
              type="button"
              className="year-hint story__bar-optional"
              onClick={() => {
                window.scrollTo(0, 0);
                selectYear(selectedYear - 1);
              }}
              disabled={busy}
              title={t('player.yearHint', { year: selectedYear, prev: selectedYear - 1 })}
            >
              <Icon name="sparkle" size={12} />
              {t('player.yearHint', { year: selectedYear, prev: selectedYear - 1 })}
            </button>
          )}
          {isCustom && (
            <button
              type="button"
              className="btn btn-quiet btn-xs"
              onClick={() => {
                window.scrollTo(0, 0);
                backToYear();
              }}
              disabled={busy}
            >
              {t('inputs.backToYear')}
            </button>
          )}

          <div className="story__bar-optional story__bar-tz">
            <div className="seg-mini" role="group" aria-label={t('player.timezone')}>
              <button
                type="button"
                className={displayTz === 'utc' ? 'is-active' : ''}
                onClick={() => setDisplayTz('utc')}
                disabled={busy}
              >
                {t('player.tzUtc')}
              </button>
              <button
                type="button"
                className={displayTz === 'local' ? 'is-active' : ''}
                onClick={() => setDisplayTz('local')}
                disabled={busy}
              >
                {t('player.tzLocal')}
              </button>
            </div>
            {displayTz === 'local' && (
              <label className="check-row check-row--xs" title={t('player.tzLocalYearHint')}>
                <input
                  type="checkbox"
                  checked={localYearBucket}
                  onChange={(e) => setLocalYearBucket(e.target.checked)}
                  disabled={busy}
                />
                <span>{t('player.tzLocalYear')}</span>
              </label>
            )}
          </div>

          <div className="seg-mini story__bar-optional" role="group" aria-label={t('player.orientation')}>
            <button
              type="button"
              className={orientation === 'portrait' ? 'is-active' : ''}
              onClick={() => setOrientation('portrait')}
              disabled={busy}
              title={t('player.portrait')}
            >
              {t('player.portrait')}
            </button>
            <button
              type="button"
              className={orientation === 'landscape' ? 'is-active' : ''}
              onClick={() => setOrientation('landscape')}
              disabled={busy}
              title={t('player.landscape')}
            >
              {t('player.landscape')}
            </button>
          </div>

          <div className="lang-toggle lang-toggle--sm story__bar-optional" role="group" aria-label={t('nav.lang')}>
            <button type="button" className={lang === 'zh-CN' ? 'is-active' : ''} onClick={() => setLang('zh-CN')} disabled={busy}>
              简中
            </button>
            <button type="button" className={lang === 'zh-TW' ? 'is-active' : ''} onClick={() => setLang('zh-TW')} disabled={busy}>
              繁中
            </button>
            <button type="button" className={lang === 'ja' ? 'is-active' : ''} onClick={() => setLang('ja')} disabled={busy}>
              日本語
            </button>
            <button type="button" className={lang === 'en' ? 'is-active' : ''} onClick={() => setLang('en')} disabled={busy}>
              EN
            </button>
          </div>

          {/* Narrow screens get a single menu instead of losing these controls. */}
          <div className="story__more" ref={moreRef}>
            <button
              type="button"
              className="btn btn-quiet btn-sm story__more-btn"
              onClick={() => setMoreOpen((open) => !open)}
              aria-expanded={moreOpen}
              aria-haspopup="true"
              aria-label={t('player.moreSettings')}
              title={t('player.moreSettings')}
              disabled={busy}
            >
              <Icon name="sliders" size={16} />
              <span className="story__btn-label">{t('player.moreSettings')}</span>
            </button>
            {moreOpen && (
              <div className="story__more-panel" role="group" aria-label={t('player.moreSettings')}>
                {showPrevYearHint && selectedYear !== null && (
                  <button
                    type="button"
                    className="year-hint story__more-hint"
                    onClick={() => {
                      setMoreOpen(false);
                      window.scrollTo(0, 0);
                      void selectYear(selectedYear - 1);
                    }}
                    disabled={busy}
                    title={t('player.yearHint', { year: selectedYear, prev: selectedYear - 1 })}
                  >
                    <Icon name="sparkle" size={12} />
                    {t('player.yearHint', { year: selectedYear, prev: selectedYear - 1 })}
                  </button>
                )}

                <div className="story__more-row">
                  <span className="story__more-label">{t('player.timezone')}</span>
                  <div className="seg-mini" role="group" aria-label={t('player.timezone')}>
                    <button
                      type="button"
                      className={displayTz === 'utc' ? 'is-active' : ''}
                      onClick={() => void setDisplayTz('utc')}
                      disabled={busy}
                    >
                      {t('player.tzUtc')}
                    </button>
                    <button
                      type="button"
                      className={displayTz === 'local' ? 'is-active' : ''}
                      onClick={() => void setDisplayTz('local')}
                      disabled={busy}
                    >
                      {t('player.tzLocal')}
                    </button>
                  </div>
                </div>
                {displayTz === 'local' && (
                  <label className="check-row check-row--xs story__more-check" title={t('player.tzLocalYearHint')}>
                    <input
                      type="checkbox"
                      checked={localYearBucket}
                      onChange={(e) => void setLocalYearBucket(e.target.checked)}
                      disabled={busy}
                    />
                    <span>{t('player.tzLocalYear')}</span>
                  </label>
                )}

                <div className="story__more-row">
                  <span className="story__more-label">{t('player.orientation')}</span>
                  <div className="seg-mini" role="group" aria-label={t('player.orientation')}>
                    <button
                      type="button"
                      className={orientation === 'portrait' ? 'is-active' : ''}
                      onClick={() => setOrientation('portrait')}
                      disabled={busy}
                      title={t('player.portrait')}
                    >
                      {t('player.portrait')}
                    </button>
                    <button
                      type="button"
                      className={orientation === 'landscape' ? 'is-active' : ''}
                      onClick={() => setOrientation('landscape')}
                      disabled={busy}
                      title={t('player.landscape')}
                    >
                      {t('player.landscape')}
                    </button>
                  </div>
                </div>

                <div className="story__more-row">
                  <span className="story__more-label">{t('nav.lang')}</span>
                  <div className="lang-toggle lang-toggle--sm" role="group" aria-label={t('nav.lang')}>
                    <button type="button" className={lang === 'zh-CN' ? 'is-active' : ''} onClick={() => setLang('zh-CN')} disabled={busy}>
                      简中
                    </button>
                    <button type="button" className={lang === 'zh-TW' ? 'is-active' : ''} onClick={() => setLang('zh-TW')} disabled={busy}>
                      繁中
                    </button>
                    <button type="button" className={lang === 'ja' ? 'is-active' : ''} onClick={() => setLang('ja')} disabled={busy}>
                      日本語
                    </button>
                    <button type="button" className={lang === 'en' ? 'is-active' : ''} onClick={() => setLang('en')} disabled={busy}>
                      EN
                    </button>
                  </div>
                </div>

                <div className="story__more-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setMoreOpen(false);
                      navigate('insights');
                    }}
                    disabled={busy}
                  >
                    <Icon name="layers" size={15} />
                    {t('player.insights')}
                  </button>
                  <span className="story__more-note">
                    <Icon name="shield" size={13} />
                    {t('player.localFirst')}
                  </span>
                </div>
              </div>
            )}
          </div>

          <button type="button" className="btn btn-primary btn-sm" onClick={openExportDialog} disabled={busy}>
            <Icon name="download" size={15} />
            <span className="story__btn-label">{t('player.export')}</span>
          </button>
          <button type="button" className="btn btn-quiet btn-sm story__bar-optional" onClick={() => navigate('insights')} disabled={busy}>
            <Icon name="layers" size={15} />
            {t('player.insights')}
          </button>
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => navigate('home')} disabled={busy}>
            <Icon name="arrowLeft" size={15} />
            <span className="story__btn-label">{t('player.exit')}</span>
          </button>
        </div>
      </header>

      <div className="story__pin">
        <div className={`story__stage story__stage--${orientation}`}>
          <canvas
            ref={canvasRef}
            className="story__canvas"
            role="img"
            aria-label={t('player.longPressHint')}
            onTouchStart={onCanvasTouchStart}
            onTouchMove={onCanvasTouchMove}
            onTouchEnd={cancelLongPress}
            onTouchCancel={cancelLongPress}
            onContextMenu={(e) => e.preventDefault()}
          />
        </div>

        <div className="story__progress" aria-hidden="true">
          <div className="story__progress-fill" ref={progressRef} />
        </div>

        <div className="story__hint" ref={hintRef} aria-hidden="true">
          <Icon name="chevronDown" size={18} />
          <span>{t('player.scrollHint')}</span>
        </div>

        <div className={`story__press-hint${pressHintShown ? '' : ' is-hidden'}`} aria-hidden="true">
          <Icon name="image" size={13} />
          <span>{t('player.longPressHint')}</span>
        </div>

        <nav className="story__rail" aria-label={t('player.sceneList')}>
          {scenes.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={`story__dot ${i === uiIndex ? 'is-active' : ''} ${i < uiIndex ? 'is-past' : ''}`}
              onClick={() => scrollToScene(i)}
              aria-label={`${i + 1}. ${sceneLabel(s, lang)}`}
              aria-current={i === uiIndex ? 'step' : undefined}
              title={sceneLabel(s, lang)}
            />
          ))}
        </nav>
      </div>

      <div className="story__track" aria-hidden="true">
        {scenes.map((s) => (
          <div key={s.id} className="story__step" />
        ))}
        <div className="story__step story__step--tail" />
      </div>

      {exportOpen && (
        <div
          className="exp-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setExportOpen(false);
          }}
        >
          <div className="exp-card" role="dialog" aria-modal="true" aria-label={t('player.export')}>
            <div className="exp-card__head">
              <div>
                <h2>{t('player.export')}</h2>
                <p>{t('export.subtitle')}</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setExportOpen(false)} aria-label={t('common.close')}>
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="exp-card__body">
              <section className="exp-sec exp-sec--frame">
                <div className="exp-frame">
                  <span className="exp-sec__title">{t('player.exportFormat')}</span>
                  <div className="exp-frame__opts" role="group" aria-label={t('player.exportFormat')}>
                    <button
                      type="button"
                      className={`exp-frame__opt ${exportOrientation === 'portrait' ? 'is-active' : ''}`}
                      aria-pressed={exportOrientation === 'portrait'}
                      onClick={() => setExportOrientation('portrait')}
                    >
                      <span className="exp-frame__ratio exp-frame__ratio--portrait" aria-hidden="true">
                        <i />
                      </span>
                      <span className="exp-frame__text">
                        <strong>{t('player.portrait')}</strong>
                        <small>1080 × 1920</small>
                      </span>
                    </button>
                    <button
                      type="button"
                      className={`exp-frame__opt ${exportOrientation === 'landscape' ? 'is-active' : ''}`}
                      aria-pressed={exportOrientation === 'landscape'}
                      onClick={() => setExportOrientation('landscape')}
                    >
                      <span className="exp-frame__ratio exp-frame__ratio--landscape" aria-hidden="true">
                        <i />
                      </span>
                      <span className="exp-frame__text">
                        <strong>{t('player.landscape')}</strong>
                        <small>1920 × 1080</small>
                      </span>
                    </button>
                  </div>
                </div>
                <label className="exp-option">
                  <span className="exp-option__text">
                    <strong>{t('export.hideQr')}</strong>
                    <small>{t('export.hideQrHint')}</small>
                  </span>
                  <input
                    type="checkbox"
                    className="exp-switch"
                    checked={exportHideQr}
                    onChange={(e) => setExportHideQr(e.target.checked)}
                    disabled={busy}
                  />
                </label>
              </section>

              <section className="exp-sec">
                <div className="exp-sec__title">{t('export.videoSection')}</div>
                <div className="exp-actions exp-actions--video">
                  <button
                    type="button"
                    className="exp-action exp-action--primary"
                    onClick={() => void runVideo(0, scenes.length - 1, '', exportOrientation)}
                  >
                    <span className="exp-action__icon"><Icon name="film" size={18} /></span>
                    <span className="exp-action__text">
                      <strong>{t('player.exportFullVideo')}</strong>
                      <small>{t('player.exportVideoDesc', { seconds: formatClock(total) })}</small>
                    </span>
                    <span className="exp-action__go" aria-hidden="true"><Icon name="arrowRight" size={16} /></span>
                  </button>
                  <button
                    type="button"
                    className="exp-action"
                    onClick={() =>
                      void runVideo(uiIndex, uiIndex, `scene-${curScene.id}`, exportOrientation)
                    }
                  >
                    <span className="exp-action__icon"><Icon name="film" size={18} /></span>
                    <span className="exp-action__text">
                      <strong>{t('player.exportSceneVideo')}</strong>
                      <small>
                        {t('player.exportSceneVideoDesc', { seconds: Math.round(curScene.duration) })} · {sceneLabel(curScene, lang)}
                      </small>
                    </span>
                    <span className="exp-action__go" aria-hidden="true"><Icon name="arrowRight" size={16} /></span>
                  </button>
                </div>
              </section>

              <section className="exp-sec">
                <div className="exp-sec__title">{t('export.imageSection')}</div>
                <div className="exp-actions exp-actions--image">
                  <button
                    type="button"
                    className="exp-action exp-action--tile"
                    onClick={() =>
                      void runPng(live.index, live.progress, `current-${scenes[live.index].id}`, exportOrientation)
                    }
                  >
                    <span className="exp-action__icon"><Icon name="image" size={18} /></span>
                    <span className="exp-action__text">
                      <strong>{t('player.saveCurrentCard')}</strong>
                      <small>{t('player.saveCurrentPngDesc', { size: exportOrientation === 'portrait' ? '1080 × 1920' : '1920 × 1080' })}</small>
                    </span>
                  </button>
                  <button type="button" className="exp-action exp-action--tile" onClick={() => void runAllCards(exportOrientation)}>
                    <span className="exp-action__icon"><Icon name="image" size={18} /></span>
                    <span className="exp-action__text">
                      <strong>{t('player.saveAllCards')}</strong>
                      <small>{t('player.saveAllPngDesc', { count: scenes.length })}</small>
                    </span>
                  </button>
                  {outroIndex >= 0 && (
                    <button
                      type="button"
                      className="exp-action exp-action--tile"
                      onClick={() => void runPng(outroIndex, 0.96, 'summary-card', exportOrientation)}
                    >
                      <span className="exp-action__icon"><Icon name="sparkle" size={18} /></span>
                      <span className="exp-action__text">
                        <strong>{t('player.saveSummaryCard')}</strong>
                        <small>{t('player.saveSummaryPngDesc', { size: exportOrientation === 'portrait' ? '1080 × 1920' : '1920 × 1080' })}</small>
                      </span>
                    </button>
                  )}
                </div>
              </section>

              <section className="exp-sec">
                <div className="exp-sec__title">{t('export.moreSection')}</div>
                <div className="exp-share-grid">
                  <button
                    type="button"
                    className="exp-share-btn exp-share-btn--accent"
                    onClick={() => void onShare()}
                    title={t('player.shareSummaryHint')}
                  >
                    <Icon name="share" size={16} />
                    {t('player.share')}
                  </button>
                  <button type="button" className="exp-share-btn" onClick={() => void onCopy()}>
                    <Icon name="copy" size={16} />
                    {t('player.copyText')}
                  </button>
                  <button
                    type="button"
                    className="exp-share-btn"
                    onClick={() => {
                      setExportOpen(false);
                      openAwardsDialog('player');
                    }}
                  >
                    <Icon name="image" size={16} />
                    {t('player.awards')}
                  </button>
                  <button
                    type="button"
                    className="exp-share-btn"
                    onClick={() => {
                      setExportOpen(false);
                      navigate('insights');
                    }}
                  >
                    <Icon name="layers" size={16} />
                    {t('player.insights')}
                  </button>
                </div>
                <p className="exp-share-hint">{t('player.shareSummaryHint')}</p>
              </section>
            </div>

            <div className="exp-card__foot">
              <div className="exp-foot__group">
                <span className="exp-foot__label">{t('player.timezone')}</span>
                <div className="seg-mini" role="group" aria-label={t('player.timezone')}>
                  <button
                    type="button"
                    className={displayTz === 'utc' ? 'is-active' : ''}
                    onClick={() => setDisplayTz('utc')}
                  >
                    {t('player.tzUtc')}
                  </button>
                  <button
                    type="button"
                    className={displayTz === 'local' ? 'is-active' : ''}
                    onClick={() => setDisplayTz('local')}
                  >
                    {t('player.tzLocal')}
                  </button>
                </div>
              </div>
              <div className="seg-mini" role="group" aria-label={t('nav.lang')}>
                <button type="button" className={lang === 'zh-CN' ? 'is-active' : ''} onClick={() => setLang('zh-CN')}>
                  简中
                </button>
                <button type="button" className={lang === 'zh-TW' ? 'is-active' : ''} onClick={() => setLang('zh-TW')}>
                  繁中
                </button>
                <button type="button" className={lang === 'ja' ? 'is-active' : ''} onClick={() => setLang('ja')}>
                  日本語
                </button>
                <button type="button" className={lang === 'en' ? 'is-active' : ''} onClick={() => setLang('en')}>
                  EN
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {exportTask && (
        <div className="exp-overlay" role="status" aria-live="polite">
          <div className="exp-overlay__card">
            <div className="exp-overlay__head">
              <span className="spinner" />
              <div>
                <div className="exp-overlay__title">
                  {t('player.exporting')}
                  {exportTask.kind !== 'png' ? ` · ${Math.floor(percent)}%` : '…'}
                </div>
                <div className="exp-overlay__sub">
                  {exportTask.kind === 'video'
                    ? t('player.exportVideoDesc', { seconds: formatClock(exportTask.durationSec) })
                    : exportTask.kind === 'cards'
                      ? t('player.saveAllCards')
                      : t('player.exporting')}
                </div>
              </div>
            </div>
            {exportTask.kind !== 'png' && (
              <>
                <div className="progress progress--export">
                  <span style={{ width: `${percent}%` }} />
                </div>
                <div className="exp-overlay__meta">
                  <span>{t('player.exportProgress', { percent: Math.floor(percent) })}</span>
                  {exportTask.kind === 'video' && (
                    <span>{t('player.exportTimeLeft', { seconds: Math.ceil(remaining) })}</span>
                  )}
                </div>
                {exportTask.kind === 'video' && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => abortRef.current?.abort()}>
                    {t('player.exportCancel')}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <ImageSaveSheet
        image={saveSheet}
        gallery={
          saveSheet?.gallery
            ? {
                index: saveSheet.gallery.index,
                total: saveSheet.gallery.total,
                busy: saveBusy,
                onPrev: () => galleryStep(-1),
                onNext: () => galleryStep(1),
              }
            : null
        }
        onClose={closeSaveSheet}
      />
    </div>
  );
}
