import { useState, useRef, useCallback } from 'react';
import { detectAllFacesDescriptors, resizeImageToMax } from '../utils/faceApi';

// ─── Constants ────────────────────────────────────────────────
const MAX_FILE_SIZE_FREE = 15 * 1024 * 1024;  // 15 MB pour comptes gratuits
const MAX_CONCURRENT     = 2;                   // slots simultanés
const MAX_RETRIES        = 3;                   // tentatives par photo
const RETRY_DELAY_MS     = 1500;               // délai entre tentatives

// ─── Helper ───────────────────────────────────────────────────
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/**
 * Hook useUploadQueue
 *
 * @param {Object}   options
 * @param {string}   options.eventId      - ID de l'événement cible
 * @param {string}   options.uploaderId   - ID de l'uploadeur
 * @param {string}   options.uploaderName - Nom affiché
 * @param {string}   options.userPlan     - 'free' | 'starter' | 'pro' (défaut: 'free')
 * @param {Function} options.onPhotoUploaded - callback après upload réussi
 * @param {Function} options.onAllDone      - callback quand toute la queue est terminée
 */
export function useUploadQueue({
  eventId,
  uploaderId,
  uploaderName,
  userPlan = 'free',
  onPhotoUploaded,
  onAllDone,
} = {}) {
  const [queue, setQueue]           = useState([]);   // items de la queue
  const [isPaused, setIsPaused]     = useState(false);
  const [isRunning, setIsRunning]   = useState(false);
  const [activeCount, setActiveCount] = useState(0);

  const pausedRef   = useRef(false);
  const runningRef  = useRef(false);
  const activeRef   = useRef(0);
  const compressRef = useRef(false);

  const isPremium = userPlan !== 'free';
  const maxConcurrent = isPremium ? 3 : MAX_CONCURRENT;
  const maxFileSize   = isPremium ? Infinity : MAX_FILE_SIZE_FREE;

  // ── Helpers pour mettre à jour un item par id ─────────────
  const updateItem = useCallback((id, patch) => {
    setQueue(prev => prev.map(q => q.id === id ? { ...q, ...patch } : q));
  }, []);

  // ── Ajouter des fichiers à la queue ───────────────────────
  const addFiles = useCallback((files) => {
    const fileArray = Array.from(files);
    const newItems = [];
    const errors   = [];

    for (const file of fileArray) {
      if (!isPremium && file.size > maxFileSize) {
        errors.push(`"${file.name}" dépasse 15 MB (${(file.size / 1024 / 1024).toFixed(1)} MB). Passez à un plan premium pour uploader sans limite.`);
        continue;
      }
      newItems.push({
        id:         Math.random().toString(36).substr(2, 9),
        file,
        filename:   file.name,
        status:     'pending',   // pending | resizing | detecting | uploading | done | failed | retrying
        thumbnail:  URL.createObjectURL(file),
        facesFound: 0,
        attempts:   0,
        error:      null,
      });
    }

    if (errors.length > 0) {
      // On retourne les erreurs pour que le composant les affiche
      return { added: newItems.length, errors };
    }

    setQueue(prev => [...prev, ...newItems]);
    return { added: newItems.length, errors: [] };
  }, [isPremium, maxFileSize]);

  // ── Traitement d'un seul item ─────────────────────────────
  const processItem = useCallback(async (item) => {
    activeRef.current++;
    setActiveCount(activeRef.current);

    let attempt = 0;
    let success = false;

    while (attempt < MAX_RETRIES && !success) {
      attempt++;
      const isRetry = attempt > 1;

      updateItem(item.id, {
        status:   isRetry ? 'retrying' : 'resizing',
        attempts: attempt,
        error:    null,
      });

      // Pause check
      while (pausedRef.current) {
        await sleep(300);
      }

      try {
        let detectedFaces = [];
        
        // Only attempt face detection for images, not videos
        if (item.file.type.startsWith('image/')) {
          // 1. Charger l'image
          const img = new Image();
          img.src = item.thumbnail;
          await new Promise((resolve, reject) => {
            img.onload  = resolve;
            img.onerror = reject;
          });

          // 2. Original Quality (No resizing for any plan)
          updateItem(item.id, { status: 'detecting' });
          const canvas = (() => {
            const c = document.createElement('canvas');
            c.width  = img.naturalWidth;
            c.height = img.naturalHeight;
            c.getContext('2d').drawImage(img, 0, 0);
            return c;
          })();

          // 3. Détection faciale
          detectedFaces = await detectAllFacesDescriptors(canvas);
        } else {
          // It's a video, skip face detection
          updateItem(item.id, { status: 'uploading' });
        }

        // 4. Upload
        updateItem(item.id, { status: 'uploading' });
        const formData = new FormData();
        formData.append('image',        item.file);
        formData.append('eventId',      eventId);
        formData.append('uploaderId',   uploaderId);
        formData.append('uploaderName', uploaderName);
        formData.append('faces',        JSON.stringify(detectedFaces));
        if (compressRef.current) {
          formData.append('compress',   'true');
        }

        const res = await fetch('/api/upload-event-photo', {
          method: 'POST',
          body:   formData,
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          // 413 = quota dépassé — pas la peine de retry
          if (res.status === 413) {
            updateItem(item.id, {
              status: 'failed',
              error:  data.error || 'Quota de stockage dépassé. Passez à un plan supérieur.',
            });
            activeRef.current--;
            setActiveCount(activeRef.current);
            return;
          }
          throw new Error(data.error || `HTTP ${res.status}`);
        }

        const data = await res.json();
        if (!data.success) throw new Error('Serveur: upload échoué');

        // ✓ Succès
        updateItem(item.id, { status: 'done', facesFound: detectedFaces.length, error: null });
        success = true;
        onPhotoUploaded?.(data.photo);

      } catch (err) {
        console.error(`[useUploadQueue] Attempt ${attempt}/${MAX_RETRIES} failed for "${item.filename}":`, err);
        if (attempt < MAX_RETRIES) {
          updateItem(item.id, {
            status: 'retrying',
            error:  `Tentative ${attempt}/${MAX_RETRIES} échouée. Nouvelle tentative dans ${RETRY_DELAY_MS / 1000}s…`,
          });
          await sleep(RETRY_DELAY_MS);
        } else {
          updateItem(item.id, {
            status: 'failed',
            error:  err.message || 'Erreur inconnue après 3 tentatives.',
          });
        }
      }
    }

    activeRef.current--;
    setActiveCount(activeRef.current);
  }, [eventId, uploaderId, uploaderName, isPremium, updateItem, onPhotoUploaded]);

  // ── Démarrer / reprendre la queue ─────────────────────────
  const start = useCallback(async (options = {}) => {
    if (options.compress !== undefined) {
      compressRef.current = options.compress;
    }

    if (runningRef.current) {
      // Déjà en cours → juste reprendre
      pausedRef.current = false;
      setIsPaused(false);
      return;
    }

    runningRef.current = true;
    pausedRef.current  = false;
    setIsRunning(true);
    setIsPaused(false);

    // Snapshot des pending au moment du démarrage
    // On va lire la queue via une ref pour éviter les stale closures
    const startLoop = async () => {
      // On réserve les items pending dans un tableau local
      let processed = new Set();

      const tick = async () => {
        if (!runningRef.current) return;

        // Récupérer les items pending depuis la state (via setQueue + callback)
        setQueue(currentQueue => {
          const pending = currentQueue.filter(
            q => q.status === 'pending' && !processed.has(q.id)
          );

          const available = maxConcurrent - activeRef.current;
          const toProcess = pending.slice(0, available);

          toProcess.forEach(item => {
            processed.add(item.id);
            processItem(item).finally(() => {
              // Check if all done
              setQueue(q => {
                const remaining = q.filter(
                  x => x.status === 'pending' || x.status === 'resizing' ||
                       x.status === 'detecting' || x.status === 'uploading' ||
                       x.status === 'retrying'
                );
                if (remaining.length === 0 && activeRef.current === 0) {
                  runningRef.current = false;
                  setIsRunning(false);
                  onAllDone?.();
                }
                return q;
              });
            });
          });

          return currentQueue; // pas de mutation
        });
      };

      // Loop de dispatch
      while (runningRef.current) {
        await sleep(200);
        if (!pausedRef.current) await tick();
      }
    };

    startLoop();
  }, [maxConcurrent, processItem, onAllDone]);

  // ── Pause ─────────────────────────────────────────────────
  const pause = useCallback(() => {
    pausedRef.current = true;
    setIsPaused(true);
  }, []);

  // ── Reprendre ─────────────────────────────────────────────
  const resume = useCallback(() => {
    pausedRef.current = false;
    setIsPaused(false);
  }, []);

  // ── Vider la queue ────────────────────────────────────────
  const clear = useCallback(() => {
    setQueue([]);
    runningRef.current = false;
    setIsRunning(false);
  }, []);

  // ── Stats dérivées ────────────────────────────────────────
  const stats = {
    total:      queue.length,
    pending:    queue.filter(q => q.status === 'pending').length,
    active:     activeCount,
    done:       queue.filter(q => q.status === 'done').length,
    failed:     queue.filter(q => q.status === 'failed').length,
    retrying:   queue.filter(q => q.status === 'retrying').length,
    progress:   queue.length > 0
                  ? Math.round((queue.filter(q => q.status === 'done').length / queue.length) * 100)
                  : 0,
  };

  return {
    queue,
    stats,
    isPaused,
    isRunning,
    addFiles,
    start,
    pause,
    resume,
    clear,
  };
}
