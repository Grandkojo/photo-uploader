const express = require('express');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { initDb, insertPhoto, listPhotos } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

const s3 = new S3Client({ region: process.env.AWS_REGION || 'us-east-1' });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

app.use(express.json());
app.use(express.static('public'));

app.get('/health', (req, res) => res.json({ status: 'healthy' }));

app.get('/api/photos', async (req, res) => {
  try {
    const photos = await listPhotos();
    res.json(photos);
  } catch (err) {
    console.error('Error listing photos:', err);
    res.status(500).json({ error: 'Failed to retrieve photos' });
  }
});

app.post('/api/photos', upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image provided' });

  const { description = '' } = req.body;
  const ext = req.file.originalname.split('.').pop();
  const s3Key = `photos/${uuidv4()}.${ext}`;

  try {
    await s3.send(new PutObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: s3Key,
      Body: req.file.buffer,
      ContentType: req.file.mimetype,
    }));

    const cloudfrontUrl = `https://${process.env.CLOUDFRONT_DOMAIN}/${s3Key}`;
    const photo = await insertPhoto({
      filename: req.file.originalname,
      s3_key: s3Key,
      description,
      cloudfront_url: cloudfrontUrl,
    });

    res.status(201).json(photo);
  } catch (err) {
    console.error('Error uploading photo:', err);
    res.status(500).json({ error: 'Failed to upload photo' });
  }
});

async function start() {
  await initDb();
  app.listen(PORT, '0.0.0.0', () => console.log(`Server running on port ${PORT}`));
}

start().catch(err => {
  console.error('Startup error:', err);
  process.exit(1);
});
