const sharp = require('sharp');
const fs = require('fs');

sharp('E:/New Downloads/STUDENT PT/classflow-ai/public/icon-512.png')
  .png({ compressionLevel: 9 })
  .toFile('E:/New Downloads/STUDENT PT/classflow-ai/public/icon-512-new.png')
  .then(() => {
    fs.renameSync(
      'E:/New Downloads/STUDENT PT/classflow-ai/public/icon-512-new.png',
      'E:/New Downloads/STUDENT PT/classflow-ai/public/icon-512.png'
    );
    console.log('icon-512.png converted to true PNG!');
    return sharp('E:/New Downloads/STUDENT PT/classflow-ai/public/icon-512.png')
      .resize(192, 192)
      .png()
      .toFile('E:/New Downloads/STUDENT PT/classflow-ai/public/icon-192.png');
  })
  .then(() => console.log('icon-192.png created!'))
  .catch(e => console.error(e));
