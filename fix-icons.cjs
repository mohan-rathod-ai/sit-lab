const sharp = require('sharp');
const path = require('path');
const src = 'E:/New Downloads/STUDENT PT/classflow-ai/public/icon-512.png';

// Force re-encode as real PNG regardless of source format
sharp(src)
  .png({ compressionLevel: 9 })
  .toBuffer()
  .then(buf => {
    require('fs').writeFileSync(src, buf);
    console.log('icon-512.png re-encoded as true PNG, size:', buf.length);
    // Also create 192x192
    return sharp(buf).resize(192, 192).png().toFile('E:/New Downloads/STUDENT PT/classflow-ai/public/icon-192.png');
  })
  .then(() => console.log('icon-192.png created!'))
  .catch(e => console.error('Error:', e));
