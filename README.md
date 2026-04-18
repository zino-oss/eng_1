# 🌟 English Pro - Lera & Zhenya

A beautiful, sleek, client-side only web app built for language learning and practice. Designed with a modern Neumorphic aesthetic, offering engaging ways to grow your vocabulary, practice conversational scenarios, and test your pronunciation.

## ✨ Features

- **🃏 Dictionary Mode (Словарик)**: Interactive drag-and-drop flashcards for word retention.
- **✍️ Fill the Blanks (Пропуски)**: Contextual sentence exercises.
- **🧩 Sentence Builder (Сборка)**: Reconstruct sentences interactively to learn grammar perfectly.
- **💬 Roleplay Scenarios (Симуляция)**: Practice typical dialogues (e.g., ordering coffee, hotel check-in) with a virtual bot.
- **🎤 Speech Practice (Произношение)**: Uses the Web Speech API to grade your pronunciation in real-time.
- **🏆 Progress Tracking**: Keeps track of your level and completion using persistent LocalStorage.
- **🌙 Dark Mode**: An elegant, easy-on-the-eyes dark theme for nighttime learning.

## 🚀 Getting Started

Since this is a fully static client-side web application, you do NOT need a server to run it.

1. Clone the repository.
   ```bash
   git clone https://github.com/your-username/english-pro.git
   ```
2. Open `index.html` in your favorite modern browser.
   - *Note: Speech Practice features work best on Chrome / Edge where `window.webkitSpeechRecognition` is supported.*

## 🛠️ Tech Stack & Architecture

- **Vanilla HTML5, CSS3, JS**: Lightweight and incredibly fast.
- **PapaParse**: Used for asynchronous data fetching and parsing CSV datasets securely.
- **Interact.js**: Super smooth cross-platform Drag-and-Drop library with mobile touch support.
- **canvas-confetti**: Because every correct answer deserves a celebration! 🎉
- **Web Speech API**: Hardware-accelerated native voice recognition for pronunciation grading.

## 🗂️ Project Structure

```
├── index.html        # Main entry point and presentation layer
├── css/
│   └── style.css     # Neumorphic styling and responsive design
├── js/
│   └── app.js        # Core game logic, state management, and Web APIs
└── data/             # Easily configurable data sources
    ├── dict.csv      # Dictionary flashcards items
    ├── blanks.csv    # Fill-in-the-blank sentences
    └── const.csv     # Sentence-building items
```

## 📝 Customizing content

You can very easily edit or add new challenges by editing the CSV files stored in `data/`. Just open them in Excel or any text editor and add rows!

---
*Created with ❤️ for Lera & Zhenya.*
