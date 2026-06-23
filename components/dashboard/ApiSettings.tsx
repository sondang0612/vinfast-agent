"use client";

import { useState, useEffect } from "react";

interface SaveState {
  saving: boolean;
  saved: boolean;
  error: string;
}

const IDLE: SaveState = { saving: false, saved: false, error: "" };

function useSaveState() {
  const [state, setState] = useState<SaveState>(IDLE);

  const run = async (fn: () => Promise<void>) => {
    setState({ saving: true, saved: false, error: "" });
    try {
      await fn();
      setState({ saving: false, saved: true, error: "" });
      setTimeout(() => setState(IDLE), 2500);
    } catch {
      setState({
        saving: false,
        saved: false,
        error: "Failed to save. Check network.",
      });
    }
  };

  return { state, run };
}

function SaveButton({
  state,
  onClick,
}: {
  state: SaveState;
  onClick: () => void;
}) {
  return (
    <div className="flex items-center gap-3 mt-1">
      <button
        onClick={onClick}
        disabled={state.saving}
        className="rounded-lg bg-vf-blue px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50 transition-colors"
      >
        {state.saving ? "Saving…" : state.saved ? "Saved ✓" : "Save"}
      </button>
      {state.error && (
        <span className="text-xs text-red-400">{state.error}</span>
      )}
    </div>
  );
}

export default function ApiSettings() {
  const [ollamaApiUrl, setOllamaApiUrl] = useState("");
  const [deepseekApiUrl, setDeepseekApiUrl] = useState("");
  const [deepseekApiKey, setDeepseekApiKey] = useState("");
  const [loaded, setLoaded] = useState(false);

  const ollamaSave = useSaveState();
  const deepseekSave = useSaveState();

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((data) => {
        setOllamaApiUrl(data.ollamaApiUrl ?? "");
        setDeepseekApiUrl(data.deepseekApiUrl ?? "");
        setDeepseekApiKey(data.deepseekApiKey ?? "");
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  const saveOllama = () =>
    ollamaSave.run(() =>
      fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ollamaApiUrl }),
      }).then((r) => {
        if (!r.ok) throw new Error();
      }),
    );

  const saveDeepseek = () =>
    deepseekSave.run(() =>
      fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deepseekApiUrl, deepseekApiKey }),
      }).then((r) => {
        if (!r.ok) throw new Error();
      }),
    );

  if (!loaded) {
    return (
      <div className="flex flex-col gap-4">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="rounded-xl bg-slate-800 border border-slate-700 p-5 animate-pulse h-32"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Ollama */}
      <div className="rounded-xl bg-slate-800 border border-slate-700 p-5">
        <h3 className="text-sm font-semibold text-slate-200 mb-0.5">Ollama</h3>
        <p className="text-xs text-slate-500 mb-4">
          Self-hosted local model. Leave blank to use the server default.
        </p>
        <div className="flex flex-col gap-3">
          <div>
            <label className="text-xs text-slate-400 mb-1 block">API URL</label>
            <input
              type="text"
              value={ollamaApiUrl}
              onChange={(e) => setOllamaApiUrl(e.target.value)}
              placeholder="e.g. http://localhost:11434"
              className="w-full rounded-lg bg-slate-700 border border-slate-600 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-vf-blue/50 transition-colors"
            />
          </div>
          <SaveButton state={ollamaSave.state} onClick={saveOllama} />
        </div>
      </div>

      {/* DeepSeek */}
      <div className="rounded-xl bg-slate-800 border border-slate-700 p-5">
        <h3 className="text-sm font-semibold text-slate-200 mb-0.5">
          DeepSeek
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Cloud provider. API key is stored in your browser and never sent to
          third parties other than DeepSeek.
        </p>
        <div className="flex flex-col gap-3">
          <div>
            <label className="text-xs text-slate-400 mb-1 block">API URL</label>
            <input
              type="text"
              value={deepseekApiUrl}
              onChange={(e) => setDeepseekApiUrl(e.target.value)}
              placeholder="e.g. https://api.deepseek.com"
              className="w-full rounded-lg bg-slate-700 border border-slate-600 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-vf-blue/50 transition-colors"
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-1 block">API Key</label>
            <input
              type="password"
              value={deepseekApiKey}
              onChange={(e) => setDeepseekApiKey(e.target.value)}
              placeholder="**********************"
              className="w-full rounded-lg bg-slate-700 border border-slate-600 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-vf-blue/50 transition-colors"
            />
          </div>
          <SaveButton state={deepseekSave.state} onClick={saveDeepseek} />
        </div>
      </div>
    </div>
  );
}
