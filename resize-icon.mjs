const sharp = require('sharp');
sharp('E:/New Downloads/STUDENT PT/classflow-ai/public/icon-512.png')
  .resize(192, 192)
  .png()
  .toFile('E:/New Downloads/STUDENT PT/classflow-ai/public/icon-192.png')
  .then(() => console.log('icon-192.png created!'))
  .catch(e => console.error(e));
