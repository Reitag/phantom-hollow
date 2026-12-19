import fs from 'fs';
import path from 'path';

const outputDir = 'build-electron';
const folderName = 'embercrest-rising-win-64';

const oldPath = path.join(outputDir, 'win-unpacked');
const newPath = path.join(outputDir, folderName);

try {
  // Looking for win-unpacked
  if (fs.existsSync(oldPath)) {
    // Delete
    if (fs.existsSync(newPath)) {
      console.log(`Removing previous build: ${newPath}`);
      fs.rmSync(newPath, { recursive: true, force: true });
    }

    // Rename
    fs.renameSync(oldPath, newPath);
    console.log(`The build is ready: ${newPath}`);
  } else {
    console.error('Error: win-unpacked directory not found.');
  }
} catch (err) {
  console.error('Error:', err.message);
}
