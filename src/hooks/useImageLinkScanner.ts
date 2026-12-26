import { useCallback, useEffect, useMemo, useRef, useState, type ClipboardEvent, type DragEvent, type RefObject } from 'react';
import { extractLinksFromImage } from '../utils/api';
import {
  extractClipboardImageFile,
  isSupportedImageFile,
  mergeExtractedLinksWithLibrary,
  prepareImageForExtraction,
  type AnnotatedExtractedImageLink,
  type PreparedImageScan,
} from '../utils/imageCapture';
import type { Bookmark } from '../types/bookmark';

type CaptureMode = 'single' | 'batch' | 'image';

interface UseImageLinkScannerOptions {
  captureMode: CaptureMode;
  isProcessing: boolean;
  isOnline: boolean;
  existingNormalizedUrls?: Set<string>;
  duplicateMatch: Bookmark | null;
  onDismissDuplicate: () => void;
  onImageScan: () => void;
}

export function useImageLinkScanner({
  captureMode,
  isProcessing,
  isOnline,
  existingNormalizedUrls,
  duplicateMatch,
  onDismissDuplicate,
  onImageScan,
}: UseImageLinkScannerOptions) {
  const [preparedImage, setPreparedImage] = useState<PreparedImageScan | null>(null);
  const [isScanningImage, setIsScanningImage] = useState(false);
  const [imageScanError, setImageScanError] = useState<string | null>(null);
  const [imageContext, setImageContext] = useState('');
  const [rawExtractedLinks, setRawExtractedLinks] = useState<
    Array<{
      url: string;
      domain: string;
      title: string;
      confidence: 'exact' | 'inferred';
      note: string;
    }>
  >([]);
  const [checkedNormalizedUrls, setCheckedNormalizedUrls] = useState<Set<string>>(new Set());
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scanRequestIdRef = useRef(0);

  const annotatedImageLinks = useMemo(
    () => mergeExtractedLinksWithLibrary(rawExtractedLinks, existingNormalizedUrls),
    [rawExtractedLinks, existingNormalizedUrls]
  );

  const selectedImageUrlsToSave = useMemo(
    () =>
      annotatedImageLinks.filter(
        (item) => !item.alreadySaved && checkedNormalizedUrls.has(item.normalizedUrl)
      ),
    [annotatedImageLinks, checkedNormalizedUrls]
  );

  const resetImageScanState = useCallback(() => {
    scanRequestIdRef.current += 1;
    setPreparedImage(null);
    setIsScanningImage(false);
    setImageScanError(null);
    setImageContext('');
    setRawExtractedLinks([]);
    setCheckedNormalizedUrls(new Set());
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const scanImageFile = async (file: File) => {
    const reqId = ++scanRequestIdRef.current;
    onImageScan();
    if (!isOnline) {
      setImageScanError(
        'You are currently offline. Screenshot link scanning needs an internet connection — switch to Single URL or Batch paste to save links offline.'
      );
      return;
    }
    setImageScanError(null);
    setImageContext('');
    setRawExtractedLinks([]);
    setCheckedNormalizedUrls(new Set());
    setIsScanningImage(true);
    if (duplicateMatch) onDismissDuplicate();

    try {
      const prepared = await prepareImageForExtraction(file);
      if (reqId !== scanRequestIdRef.current) return;
      setPreparedImage(prepared);

      const res = await extractLinksFromImage({
        mimeType: prepared.mimeType,
        base64Data: prepared.base64Data,
        fileName: prepared.fileName,
      });
      if (reqId !== scanRequestIdRef.current) return;

      setImageContext(res.detectedContext || '');

      if (res.status === 'unavailable' || res.status === 'error') {
        setImageScanError(res.reason || 'Could not extract links from this image.');
        return;
      }

      if (res.status === 'empty' || res.links.length === 0) {
        setImageScanError(
          res.reason || 'No public URLs or recognizable websites were found in this image.'
        );
        return;
      }

      const annotated = mergeExtractedLinksWithLibrary(res.links, existingNormalizedUrls);
      setRawExtractedLinks(res.links);
      const initialChecked = new Set<string>();
      for (const item of annotated) {
        if (!item.alreadySaved) {
          initialChecked.add(item.normalizedUrl);
        }
      }
      setCheckedNormalizedUrls(initialChecked);
    } catch (err) {
      if (reqId !== scanRequestIdRef.current) return;
      setImageScanError(
        err instanceof Error ? err.message : 'Could not read the selected image.'
      );
    } finally {
      if (reqId === scanRequestIdRef.current) {
        setIsScanningImage(false);
      }
    }
  };

  const scanImageFileRef = useRef(scanImageFile);
  scanImageFileRef.current = scanImageFile;

  useEffect(() => {
    if (captureMode !== 'image') return;
    const onWindowPaste = (e: globalThis.ClipboardEvent) => {
      if (isProcessing || isScanningImage) return;
      const target = e.target;
      if (target instanceof HTMLElement && target.closest('[role="dialog"]')) return;
      const imageFile = extractClipboardImageFile(e.clipboardData);
      if (imageFile) {
        e.preventDefault();
        void scanImageFileRef.current(imageFile);
      }
    };
    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, [captureMode, isProcessing, isScanningImage]);

  const handleImagePaste = (e: ClipboardEvent<HTMLElement>): boolean => {
    const imageFile = extractClipboardImageFile(e.clipboardData);
    if (imageFile) {
      e.preventDefault();
      void scanImageFile(imageFile);
      return true;
    }
    return false;
  };

  const handleImageDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDraggingImage(false);
    if (isProcessing || isScanningImage) return;
    const dropped = Array.from(e.dataTransfer.files || []).find((f) => isSupportedImageFile(f));
    if (dropped) {
      void scanImageFile(dropped);
    } else if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      resetImageScanState();
      onImageScan();
      setImageScanError('Please drop a PNG, JPEG, WebP, or GIF image file.');
    }
  };

  const annotatedLinks: AnnotatedExtractedImageLink[] = annotatedImageLinks;

  return {
    preparedImage,
    isScanningImage,
    imageScanError,
    imageContext,
    checkedNormalizedUrls,
    setCheckedNormalizedUrls,
    isDraggingImage,
    setIsDraggingImage,
    fileInputRef,
    annotatedImageLinks: annotatedLinks,
    selectedImageUrlsToSave,
    resetImageScanState,
    scanImageFile,
    handleImagePaste,
    handleImageDrop,
  };
}
