import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function copyModels() {
  const sourceDir = path.join(__dirname, '..', 'node_modules', '@vladmandic', 'face-api', 'model');
  const destDir = path.join(__dirname, '..', 'public', 'models');

  console.log(`Source models path: ${sourceDir}`);
  console.log(`Destination models path: ${destDir}`);

  if (!existsSync(sourceDir)) {
    console.error('Error: Source models directory does not exist. Ensure @vladmandic/face-api is installed.');
    process.exit(1);
  }

  await fs.mkdir(destDir, { recursive: true });

  try {
    const files = await fs.readdir(sourceDir);
    let copiedCount = 0;

    for (const file of files) {
      // Copy only face detection, landmarks and recognition files
      if (
        file.includes('ssd_mobilenetv1') ||
        file.includes('face_landmark_68') ||
        file.includes('face_recognition')
      ) {
        const srcPath = path.join(sourceDir, file);
        const destPath = path.join(destDir, file);
        await fs.copyFile(srcPath, destPath);
        console.log(`Copied: ${file}`);
        copiedCount++;
      }
    }

    console.log(`Successfully copied ${copiedCount} model files to public/models/`);
  } catch (error) {
    console.error('Error copying models:', error);
    process.exit(1);
  }
}

copyModels();
