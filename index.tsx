/**
 * @fileoverview Control real time music with a MIDI controller
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { PlaybackState, Prompt } from './types';
import { GoogleGenAI, LiveMusicFilteredPrompt } from '@google/genai';
import { PromptDjMidi } from './components/PromptDjMidi';
import { ToastMessage } from './components/ToastMessage';
import { LiveMusicHelper } from './utils/LiveMusicHelper';
import { AudioAnalyser } from './utils/AudioAnalyser';
import './components/GeminiPrompt';
import { GeminiPrompt } from './components/GeminiPrompt';

const PRESETS_FILE = 'presets.json';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!, apiVersion: 'v1alpha' });
const model = 'lyria-realtime-exp';

let currentPrompts: Map<string, Prompt>;

let liveMusicHelper: LiveMusicHelper;

function main() {
  const initialPrompts = buildInitialPrompts();
  currentPrompts = initialPrompts;

  const pdjMidi = new PromptDjMidi(initialPrompts);
  document.body.appendChild(pdjMidi);

  const toastMessage = new ToastMessage();
  document.body.appendChild(toastMessage);

  liveMusicHelper = new LiveMusicHelper(ai, model);
  liveMusicHelper.setWeightedPrompts(initialPrompts);

  const audioAnalyser = new AudioAnalyser(liveMusicHelper.audioContext);
  liveMusicHelper.extraDestination = audioAnalyser.node;

  pdjMidi.addEventListener('prompts-changed', ((e: Event) => {
    const customEvent = e as CustomEvent<Map<string, Prompt>>;
    const prompts = customEvent.detail;
    currentPrompts = prompts;
    liveMusicHelper.setWeightedPrompts(prompts);
  }));

  pdjMidi.addEventListener('play-pause', () => {
    liveMusicHelper.playPause();
  });

  pdjMidi.addEventListener('bpm-changed', ((e: Event) => {
    const customEvent = e as CustomEvent<number>;
    liveMusicHelper.setBpm(customEvent.detail);
  }));

  liveMusicHelper.addEventListener('playback-state-changed', ((e: Event) => {
    const customEvent = e as CustomEvent<PlaybackState>;
    const playbackState = customEvent.detail;
    pdjMidi.playbackState = playbackState;
    playbackState === 'playing' ? audioAnalyser.start() : audioAnalyser.stop();
  }));

  liveMusicHelper.addEventListener('filtered-prompt', ((e: Event) => {
    const customEvent = e as CustomEvent<LiveMusicFilteredPrompt>;
    const filteredPrompt = customEvent.detail;
    toastMessage.show(filteredPrompt.filteredReason!)
    pdjMidi.addFilteredPrompt(filteredPrompt.text!);
  }));

  const errorToast = ((e: Event) => {
    const customEvent = e as CustomEvent<string>;
    const error = customEvent.detail;
    toastMessage.show(error);
  });

  liveMusicHelper.addEventListener('error', errorToast);
  pdjMidi.addEventListener('error', errorToast);

  audioAnalyser.addEventListener('audio-level-changed', ((e: Event) => {
    const customEvent = e as CustomEvent<number>;
    const level = customEvent.detail;
    pdjMidi.audioLevel = level;
  }));

}

function buildInitialPrompts() {
  // Pick 3 random prompts to start at weight = 1
  const startOn = [...DEFAULT_PROMPTS]
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);

  const prompts = new Map<string, Prompt>();

  for (let i = 0; i < DEFAULT_PROMPTS.length; i++) {
    const promptId = `prompt-${i}`;
    const prompt = DEFAULT_PROMPTS[i];
    const { text, color } = prompt;
    prompts.set(promptId, {
      promptId,
      text,
      weight: startOn.includes(prompt) ? 1 : 0,
      cc: i,
      color,
    });
  }

  return prompts;
}

let DEFAULT_PROMPTS = [
  // The Shire (Row 1) - Greens and Golds
  { color: '#5a8c21', text: 'Tin Whistle Melody' },
  { color: '#e6c300', text: 'Cozy Fiddle' },
  { color: '#a87300', text: 'Lute Strumming' },
  { color: '#745800', text: 'Gentle Bodhrán Beat' },

  // Rivendell (Row 2) - Blues and Purples
  { color: '#3d7aab', text: 'Elven Harp Arpeggios' },
  { color: '#8a73a6', text: 'Celestial Choir' },
  { color: '#c0d6e4', text: 'Crystalline Chimes' },
  { color: '#5a4f91', text: 'Lamenting Cello' },

  // Moria (Row 3) - Grays and Oranges
  { color: '#595959', text: 'Dwarven War Drums' },
  { color: '#acacac', text: 'Clanging Anvils' },
  { color: '#de7c00', text: 'Echoing Horns' },
  { color: '#4a443b', text: 'Low Male Chanting' },

  // Mordor (Row 4) - Reds and Blacks
  { color: '#a10000', text: 'Discordant Brass' },
  { color: '#ff4d00', text: 'Scraping Strings' },
  { color: '#4a0000', text: 'Volcanic Rumble' },
  { color: '#292929', text: 'Orcish War Horns' },
];




async function getPresets(): Promise<{[key: string]: any[]}> {
  try {
    const presetsFromStorage = localStorage.getItem('midi-earth-presets');
    return presetsFromStorage ? JSON.parse(presetsFromStorage) : {};
  } catch (error) {
    console.error('Error loading presets:', error);
    return {};
  }
}

async function savePreset(name: string, prompts: any[]) {
  const presets = await getPresets();
  presets[name] = prompts;
  try {
    // This is a client-side app, so we can't write to the file system directly.
    // We'll store the presets in localStorage for now.
    localStorage.setItem('midi-earth-presets', JSON.stringify(presets));
    console.log('Saved presets:', presets);
  } catch (error) {
    console.error('Error saving preset:', error);
  }
}

async function loadPreset(name: string): Promise<any[]> {
  const presets = await getPresets();
  return presets[name] || [];
}

async function deletePreset(name: string) {
  const presets = await getPresets();
  delete presets[name];
  try {
    localStorage.setItem('midi-earth-presets', JSON.stringify(presets));
  } catch (error) {
    console.error('Error deleting preset:', error);
  }
}

main();

const geminiPrompt = document.createElement('gemini-prompt') as GeminiPrompt;
getPresets().then(presets => {
  geminiPrompt.presets = Object.keys(presets);
});
document.body.appendChild(geminiPrompt);

geminiPrompt.addEventListener('submit-prompt', async (e) => {
  geminiPrompt.loading = true;
  try {
    const { prompt, simple } = (e as CustomEvent).detail;
    const apiKey = process.env.GEMINI_API_KEY!;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent`;

    let newPromptsRequest = `
    You are an expert in music theory and composition. Your task is to generate a list of 16 short musical prompts for a real-time music generation system. These prompts will be used as "tuners" to influence the generated music.

    The user has provided the following theme: "${prompt}".

    Please generate a JSON array of 16 objects. Each object should have a 'text' and a 'color' property.

    - The 'text' should be a descriptive musical idea related to the theme. Use adjectives to describe mood, genre, and instrumentation. For example, instead of "violin", use "soaring violin melody". Instead of "drums", use "heavy, driving drum beat".
    - The 'text' must be a musical instrument or a sound that can be produced by an instrument or voice. It can be themed, but it must be a musical element. For example, "orcish war horns" is good, but "volcanic rumble" is not.
    - The prompts should offer a range of musical ideas that can be combined and layered to create a rich musical landscape. Think about providing a variety of melodic, harmonic, and rhythmic elements.
    - The 'color' should be a hex code that represents the mood of the prompt.
    - The 'text' for each prompt must be very short, with a maximum of 3 words.

    Your response should only be the JSON array, with no other text or formatting.
  `;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: newPromptsRequest
          }]
        }]
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP error! status: ${response.status} ${errorText}`);
    }

    const data = await response.json();
    let text = data.candidates[0].content.parts[0].text;
    text = text.replace(/```json/g, '').replace(/```/g, '');
    const newPrompts = JSON.parse(text);
    
    DEFAULT_PROMPTS = newPrompts;
    
    // Clear the body and re-initialize the app
    document.body.innerHTML = '';
    main();
    document.body.appendChild(geminiPrompt);

  } catch (error) {
    console.error('Error generating new prompts:', error);
    const toastMessage = new ToastMessage();
    document.body.appendChild(toastMessage);
    toastMessage.show('Error generating new prompts. Please check the console for details.');
  } finally {
    geminiPrompt.loading = false;
  }
});

geminiPrompt.addEventListener('save-preset', async (e) => {
  const name = (e as CustomEvent).detail;
  const promptsToSave = Array.from(currentPrompts.values()).map(p => ({ text: p.text, color: p.color }));
  await savePreset(name, promptsToSave);
  const presets = await getPresets();
  geminiPrompt.presets = Object.keys(presets);
});

geminiPrompt.addEventListener('load-preset', async (e) => {
  if (liveMusicHelper) {
    liveMusicHelper.stop();
  }
  const name = (e as CustomEvent).detail;
  DEFAULT_PROMPTS = await loadPreset(name);
  document.body.innerHTML = '';
  main();
  document.body.appendChild(geminiPrompt);
});

geminiPrompt.addEventListener('delete-preset', async (e) => {
  const name = (e as CustomEvent).detail;
  await deletePreset(name);
  const presets = await getPresets();
  geminiPrompt.presets = Object.keys(presets);
});

