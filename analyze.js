const express = require("express");
const cors = require("cors");
const puppeteer = require("puppeteer");
const { OpenAI } = require("openai");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

app.post("/api/analyze", async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: "No URL provided" });

  try {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: "networkidle2" });

    const content = await page.evaluate(() => {
      const getAllText = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          return node.textContent.trim();
        }
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          node.tagName !== "SCRIPT" &&
          node.tagName !== "STYLE"
        ) {
          return Array.from(node.childNodes).map(getAllText).join(" ");
        }
        return "";
      };
      return getAllText(document.body);
    });

    await browser.close();

    const gptResponse = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content:
            "You are a UI/UX assistant. Break down this webpage into UI components like headers, buttons, forms, cards, sections, and describe their purpose.",
        },
        {
          role: "user",
          content: `Analyze this content:\n\n${content}`,
        },
      ],
      temperature: 0.2,
    });

    const gptOutput = gptResponse.choices[0].message.content;
    res.json({ result: gptOutput });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to analyze page" });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log("Server running on port " + PORT));
