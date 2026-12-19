import fs from 'fs';
import path from 'path';

const files = ['CREDITS.txt', 'THIRD_PARTY_LICENSES.txt'];
const destDir = 'public';

try {
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }

  for (const file of files) {
    if (fs.existsSync(file)) {
      fs.copyFileSync(file, path.join(destDir, file));
      console.log(`Copied ${file} -> ${destDir}/`);
    } else {
      console.warn(`Warning: ${file} not found in project root.`);
    }
  }
} catch (err) {
  console.error('Error copying legal files:', err.message);
  process.exit(1);
}
