// ==========================================
// KALID AI PHOTO EDITOR
// Backend for Botpress / Webchat
// ==========================================

const express = require("express");
const cors = require("cors");
const multer = require("multer");
const OpenAI = require("openai");

const app = express();

app.use(cors());
app.use(express.json({ limit: "2mb" }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Please upload JPG, PNG, or WEBP image."));
    }
  }
});

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Health check
app.get("/", (req, res) => {
  res.json({
    status: "online",
    service: "Kalid AI Photo Editor",
    message: "Photo editing backend is ready."
  });
});

// Edit uploaded photo
app.post("/edit", upload.single("image"), async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({
        error: "OPENAI_API_KEY is not configured."
      });
    }

    if (!req.file) {
      return res.status(400).json({
        error: "Please upload a photo."
      });
    }

    const userPrompt = (req.body.prompt || "").trim();

    if (!userPrompt) {
      return res.status(400).json({
        error: "Please describe how you want to edit the photo."
      });
    }

    const safePrompt = `
Edit the uploaded photograph according to this request:

${userPrompt}

IMPORTANT INSTRUCTIONS:
- Preserve the person's original identity and facial features.
- Do not change the face, eyes, nose, lips, skin identity, or expression unnecessarily.
- Keep the person recognizable as the same person.
- Make the requested changes look natural and realistic.
- Do not add text, logos, or watermarks unless requested.
- Preserve important details that were not requested to change.
`;

    const imageFile = await OpenAI.toFile(
      req.file.buffer,
      req.file.originalname,
      { type: req.file.mimetype }
    );

    const result = await openai.images.edit({
      model: "gpt-image-2.6-sunburst",
      image: imageFile,
      prompt: safePrompt,
      size: "1024x1024",
      quality: "medium",
      output_format: "jpeg"
    });

    const imageBase64 = result.data?.[0]?.b64_json;

    if (!imageBase64) {
      throw new Error("The image service returned no edited image.");
    }

    return res.json({
      success: true,
      message: "Your photo has been edited successfully.",
      image: `data:image/jpeg;base64,${imageBase64}`
    });

  } catch (error) {
    console.error("Photo editing error:", error);

    return res.status(500).json({
      success: false,
      error: "Photo editing failed. Please try again."
    });
  }
});

// Upload and validation errors
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      error: "Image is too large. Maximum size is 10 MB."
    });
  }

  if (err) {
    return res.status(400).json({
      error: err.message || "Invalid upload."
    });
  }

  next();
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Kalid AI Photo Editor running on port ${PORT}`);
});