import React, { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import "./App.css";

export default function App() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState("idle");
  const [voices, setVoices] = useState([]);

  const chatEndRef = useRef(null);
  const recognitionRef = useRef(null);

  // Load voices
  useEffect(() => {
    const loadVoices = () => {
      setVoices(speechSynthesis.getVoices());
    };
    loadVoices();
    speechSynthesis.onvoiceschanged = loadVoices;
  }, []);

  // Auto scroll
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // 🎤 Voice input
  const startListening = () => {
    if (!("webkitSpeechRecognition" in window)) {
      alert("Voice not supported");
      return;
    }

    if (status !== "idle") return;

    const recognition = new window.webkitSpeechRecognition();
    recognitionRef.current = recognition;

    recognition.lang = "en-US";
    recognition.interimResults = true;

    setStatus("listening");

    recognition.onresult = (event) => {
      const text = event.results[0][0].transcript;
      if (event.results[0].isFinal) {
        recognition.stop(); // ✅ prevent duplicate firing
        sendMessage(text);
      }
    };

    recognition.onend = () => setStatus("idle");
    recognition.onerror = () => setStatus("idle");

    recognition.start();
  };

  // ⛔ Stop everything
  const stopAll = () => {
    recognitionRef.current?.stop();
    speechSynthesis.cancel();
    setStatus("idle");
  };

  // 💬 Send message
  const sendMessage = async (voiceInput = null) => {
    if (status === "thinking") return;

    const messageText = voiceInput || input;
    if (!messageText.trim()) return;

    const userMsg = {
      sender: "user",
      text: messageText,
      time: new Date().toLocaleTimeString()
    };

    const typingMsg = {
      sender: "bot",
      text: "...",
      typing: true
    };

    // ✅ FIX: only ONE update (no duplicates)
    setMessages((prev) => [...prev, userMsg, typingMsg]);

    setInput("");
    setStatus("thinking");

    try {
      const res = await fetch("http://127.0.0.1:8000/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: messageText })
      });

      const data = await res.json();

      setMessages((prev) => {
        const updated = [...prev];
        updated.pop(); // remove typing
        updated.push({
          sender: "bot",
          text: data.response,
          time: new Date().toLocaleTimeString()
        });
        return updated;
      });

      speak(data.response);

    } catch (err) {
      setMessages((prev) => {
        const updated = [...prev];
        updated.pop();
        updated.push({ sender: "bot", text: "⚠️ Error. Try again." });
        return updated;
      });
      setStatus("idle");
    }
  };

  // 🔊 Speak
  const speak = (text) => {
    setStatus("speaking");

    const utterance = new SpeechSynthesisUtterance(text);
    const preferred = voices.find(v => v.name.includes("UK")) || voices[0];

    if (preferred) utterance.voice = preferred;

    utterance.rate = 1;
    utterance.pitch = 1;

    utterance.onend = () => setStatus("idle");

    speechSynthesis.speak(utterance);
  };

  const getStatus = () => {
    if (status === "listening") return "🎤 Listening...";
    if (status === "thinking") return "💭 Thinking...";
    if (status === "speaking") return "🔊 Speaking...";
    return "Idle";
  };

  return (
    <div className="app">
      <div className="center-box">

        <div className="header">Mini AI Assistant</div>

        <div className={`voice-circle ${status !== "idle" ? "active" : ""}`}></div>

        <div className="status">{getStatus()}</div>

        <div className="chat-box">
          {messages.map((msg, i) => (
            <div key={i} className={`message ${msg.sender}`}>
              {msg.typing ? (
                <span className="typing">...</span>
              ) : (
                <ReactMarkdown>{msg.text}</ReactMarkdown>
              )}
              {msg.time && <div className="time">{msg.time}</div>}
            </div>
          ))}
          <div ref={chatEndRef}></div>
        </div>

        <div className="input-area">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            placeholder="Ask Mini anything..."
            disabled={status === "thinking"}
          />

          <button onClick={() => sendMessage()}>Send</button>
          <button className="mic" onClick={startListening}>🎤</button>
          <button className="stop" onClick={stopAll}>⏹</button>
        </div>

      </div>
    </div>
  );
}