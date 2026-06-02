import * as faceapi from '@vladmandic/face-api';

let modelsPromise = null;

/**
 * Loads the face-api.js models from the public folder.
 * Returns a promise that resolves when models are ready.
 */
export function loadModels() {
  if (modelsPromise) return modelsPromise;

  modelsPromise = (async () => {
    // Intercept fetch to bypass browser cache for model files
    const originalFetch = window.fetch;
    window.fetch = function (input, init) {
      let url = typeof input === 'string' ? input : (input && input.url);
      if (url && url.includes('/models/')) {
        const separator = url.includes('?') ? '&' : '?';
        const busterUrl = `${url}${separator}cb=${Date.now()}`;
        return originalFetch(busterUrl, { ...init, cache: 'no-store' });
      }
      return originalFetch.apply(this, arguments);
    };

    try {
      const MODEL_URL = '/models';
      // Load SSD MobileNet V1, Face Landmarks 68, and Face Recognition models
      await Promise.all([
        faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
      ]);
      console.log('Face-api models loaded successfully.');
      return true;
    } catch (error) {
      console.error('Error loading face-api models:', error);
      modelsPromise = null; // Allow retry on failure
      throw error;
    } finally {
      // Restore original fetch
      window.fetch = originalFetch;
    }
  })();

  return modelsPromise;
}

/**
 * Detects a single face in an image and extracts its landmark descriptor.
 * Used for guest registration/login and direct lookup.
 * @param {HTMLImageElement|HTMLVideoElement|HTMLCanvasElement} element - The source element.
 * @returns {Promise<{descriptor: Float32Array, detection: any}|null>}
 */
export async function detectSingleFaceDescriptor(element) {
  await loadModels();
  
  // Use SSD Mobilenet V1 detector for high accuracy
  const detection = await faceapi.detectSingleFace(element)
    .withFaceLandmarks()
    .withFaceDescriptor();

  if (!detection) return null;

  return {
    descriptor: Array.from(detection.descriptor), // Convert Float32Array to regular Array for JSON serialization
    box: {
      x: detection.detection.box.x,
      y: detection.detection.box.y,
      width: detection.detection.box.width,
      height: detection.detection.box.height
    }
  };
}

/**
 * Detects all faces in an image and extracts their descriptors.
 * Used for event photo uploading.
 * @param {HTMLImageElement|HTMLVideoElement|HTMLCanvasElement} element - The source element.
 * @returns {Promise<Array<{box: {x,y,width,height}, descriptor: Array<number>}>>}
 */
export async function detectAllFacesDescriptors(element) {
  await loadModels();

  const detections = await faceapi.detectAllFaces(element)
    .withFaceLandmarks()
    .withFaceDescriptors();

  return detections.map(det => ({
    box: {
      x: Math.round(det.detection.box.x),
      y: Math.round(det.detection.box.y),
      width: Math.round(det.detection.box.width),
      height: Math.round(det.detection.box.height)
    },
    descriptor: Array.from(det.descriptor)
  }));
}

/**
 * Resize a base64 or image source to avoid sending too large payloads to the face-api detector
 * and keep the aspect ratio.
 */
export function resizeImageToMax(imgElement, maxDim = 1000) {
  const canvas = document.createElement('canvas');
  let width = imgElement.naturalWidth || imgElement.width;
  let height = imgElement.naturalHeight || imgElement.height;

  if (width > maxDim || height > maxDim) {
    if (width > height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(imgElement, 0, 0, width, height);
  return canvas;
}
