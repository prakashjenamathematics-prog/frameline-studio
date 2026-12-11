import { type LanguageCode, SUPPORTED_LANGUAGES } from '@frameline/shared';
import { Mic, Plus, RefreshCw, Trash2, UserCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useStudioStore } from '../../store/useStudioStore';

export function CharacterLibraryView() {
  const { characters, createCharacter, deleteCharacter } = useStudioStore();

  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [descriptionPrompt, setDescriptionPrompt] = useState('');
  const [wardrobePrompt, setWardrobePrompt] = useState('');
  const [referenceImageUrl, setReferenceImageUrl] = useState('');
  const [voiceLanguage, setVoiceLanguage] = useState<LanguageCode>('en');
  const [voiceId, setVoiceId] = useState(
    SUPPORTED_LANGUAGES[0]?.accents[0]?.voiceId ?? 'fl_en_us_alex'
  );
  const [visualSeed, setVisualSeed] = useState(() =>
    Math.floor(100000 + Math.random() * 899999)
  );
  const [saving, setSaving] = useState(false);

  const selectedLangOption =
    SUPPORTED_LANGUAGES.find((l) => l.code === voiceLanguage) ?? SUPPORTED_LANGUAGES[0]!;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !descriptionPrompt.trim()) return;
    setSaving(true);
    try {
      await createCharacter({
        name: name.trim(),
        handle: handle.trim() || name.trim(),
        descriptionPrompt: descriptionPrompt.trim(),
        wardrobePrompt: wardrobePrompt.trim() || undefined,
        referenceImageUrl: referenceImageUrl.trim() || undefined,
        voiceId,
        voiceLanguage,
        visualSeed,
      });
      setName('');
      setHandle('');
      setDescriptionPrompt('');
      setWardrobePrompt('');
      setReferenceImageUrl('');
      setVisualSeed(Math.floor(100000 + Math.random() * 899999));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-studio-bg p-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-6">
        {/* Create Character Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-studio-surface border border-studio-border rounded-xl p-5 space-y-4 h-fit"
        >
          <div>
            <h2 className="text-base font-semibold">New Character Anchor</h2>
            <p className="text-xs text-studio-secondary">
              Mention <span className="font-timecode">@Handle</span> in any script scene to lock
              identity, seed, and voice.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-studio-secondary">Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sen"
                className="w-full px-3 py-1.5 text-sm bg-studio-bg border border-studio-border rounded-lg"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-studio-secondary">@Handle</label>
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="Aarav"
                className="w-full px-3 py-1.5 text-sm font-timecode bg-studio-bg border border-studio-border rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-studio-secondary">
              Physical &amp; Facial Prompt
            </label>
            <textarea
              required
              rows={3}
              value={descriptionPrompt}
              onChange={(e) => setDescriptionPrompt(e.target.value)}
              placeholder="32-year-old documentary presenter, short dark hair, warm natural lighting, sharp 35mm realism"
              className="w-full px-3 py-2 text-xs bg-studio-bg border border-studio-border rounded-lg"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-studio-secondary">
              Wardrobe / Signature Style
            </label>
            <input
              type="text"
              value={wardrobePrompt}
              onChange={(e) => setWardrobePrompt(e.target.value)}
              placeholder="Charcoal matte field jacket over dark tee"
              className="w-full px-3 py-1.5 text-xs bg-studio-bg border border-studio-border rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-studio-secondary">Voice Language</label>
              <select
                value={voiceLanguage}
                onChange={(e) => {
                  const nextLang = e.target.value as LanguageCode;
                  setVoiceLanguage(nextLang);
                  const langOpt = SUPPORTED_LANGUAGES.find((l) => l.code === nextLang);
                  if (langOpt?.accents[0]) {
                    setVoiceId(langOpt.accents[0].voiceId);
                  }
                }}
                className="w-full px-2.5 py-1.5 text-xs bg-studio-bg border border-studio-border rounded-lg"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-studio-secondary">Voice ID</label>
              <select
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-studio-bg border border-studio-border rounded-lg"
              >
                {selectedLangOption.accents.map((acc) => (
                  <option key={acc.voiceId} value={acc.voiceId}>
                    {acc.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-studio-secondary">Visual Seed</label>
              <div className="flex gap-1">
                <input
                  type="number"
                  value={visualSeed}
                  onChange={(e) => setVisualSeed(Number(e.target.value) || 100000)}
                  className="w-full px-2.5 py-1.5 text-xs font-timecode bg-studio-bg border border-studio-border rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => setVisualSeed(Math.floor(100000 + Math.random() * 899999))}
                  className="px-2 border border-studio-border rounded-lg bg-studio-panel"
                  title="Randomize Seed"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-studio-secondary">Reference URL</label>
              <input
                type="url"
                value={referenceImageUrl}
                onChange={(e) => setReferenceImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-2.5 py-1.5 text-xs bg-studio-bg border border-studio-border rounded-lg"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2 bg-studio-blue hover:bg-studio-blueHover text-white text-xs font-medium rounded-lg flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Character to Library'}
          </button>
        </form>

        {/* Character Roster */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">
              Synced Character Library ({characters.length})
            </h2>
            <span className="text-xs text-studio-secondary">
              Available across Web &amp; Mobile
            </span>
          </div>

          {characters.length === 0 ? (
            <div className="bg-studio-surface border border-studio-border rounded-xl p-8 text-center text-xs text-studio-secondary">
              No characters saved yet. Create a character on the left to use @mentions in scripts.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {characters.map((char) => (
                <div
                  key={char.id}
                  className="bg-studio-surface border border-studio-border rounded-xl p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-studio-panel border border-studio-border flex items-center justify-center">
                        <UserCheck className="w-4 h-4 text-studio-blue" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold">{char.name}</h3>
                        <span className="text-xs font-timecode text-studio-blue">
                          @{char.handle}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteCharacter(char.id)}
                      className="p-1.5 text-studio-muted hover:text-red-400"
                      aria-label={`Delete ${char.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-xs text-studio-secondary leading-relaxed">
                    {char.descriptionPrompt}
                  </p>

                  {char.wardrobePrompt && (
                    <p className="text-[11px] text-studio-muted">
                      Wardrobe: {char.wardrobePrompt}
                    </p>
                  )}

                  <div className="pt-2 border-t border-studio-borderSubtle flex items-center justify-between text-[11px] text-studio-secondary">
                    <span className="flex items-center gap-1">
                      <Mic className="w-3 h-3" /> {char.voiceId} ({char.voiceLanguage})
                    </span>
                    <span className="font-timecode">Seed #{char.visualSeed}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
