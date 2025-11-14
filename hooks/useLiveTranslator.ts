
import { useState, useRef, useCallback } from 'react';
// FIX: Removed LiveSession from import as it is not exported from @google/genai.
import { GoogleGenAI, LiveServerMessage, Modality, Blob } from '@google/genai';
// FIX: Added missing LanguageOption type import.
import type { LanguageCode, Turn, Language, LanguageOption } from '../types.ts';

// FIX: @google/genai does not export LiveSession, so we define a minimal interface
// for type safety based on its usage in this hook.
interface LiveSession {
  // FIX: Updated the close method's return type from Promise<void> to void to match the actual Session object from the SDK.
  close(): void;
  // FIX: Added sendRealtimeInput method to the interface to match its usage.
  sendRealtimeInput(body: { media: Blob }): void;
}

// Audio processing helper functions
function encode(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  // FIX: Corrected typo from Uint8A rray to Uint8Array.
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

function createBlob(data: Float32Array): Blob {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
        int16[i] = data[i] * 32768;
    }
    return {
        data: encode(new Uint8Array(int16.buffer)),
        mimeType: 'audio/pcm;rate=16000',
    };
}


interface UseLiveTranslatorProps {
  sourceLang: LanguageOption;
  targetLang: LanguageOption;
  onTurnUpdate: (turn: Turn) => void;
  onHistoryReset: () => void;
}

export function useLiveTranslator({
  sourceLang,
  targetLang,
  onTurnUpdate,
  onHistoryReset
}: UseLiveTranslatorProps) {
  const [isConnecting, setIsConnecting] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sessionRef = useRef<LiveSession | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const inputTranscriptRef = useRef('');
  const outputTranscriptRef = useRef('');
  const activeTurnIdRef = useRef<string | null>(null);
  
  const sources = useRef(new Set<AudioBufferSourceNode>()).current;
  const nextStartTime = useRef(0);

  const stopTranslation = useCallback(async () => {
    if (sessionRef.current) {
      // FIX: Removed `await` as session.close() is synchronous and returns void.
      sessionRef.current.close();
      sessionRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (scriptProcessorRef.current) {
        scriptProcessorRef.current.disconnect();
        scriptProcessorRef.current = null;
    }
    if (inputAudioContextRef.current) {
      await inputAudioContextRef.current.close();
      inputAudioContextRef.current = null;
    }
    if (outputAudioContextRef.current) {
      await outputAudioContextRef.current.close();
      outputAudioContextRef.current = null;
    }
    
    sources.forEach(source => source.stop());
    sources.clear();
    nextStartTime.current = 0;
    activeTurnIdRef.current = null;
    
    setIsTranslating(false);
    setIsConnecting(false);
    onHistoryReset();
  }, [onHistoryReset, sources]);

  const startTranslation = useCallback(async () => {
    if (isTranslating || isConnecting) return;
    
    setError(null);
    setIsConnecting(true);

    try {
      if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set.");
      }
      
      if (navigator.permissions) {
        const permission = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        if (permission.state === 'denied') {
          throw new Error("Microphone permission denied. Please enable it in your browser settings to use this feature.");
        }
      }
      
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = audioStream;

      // FIX: Cast window to any to allow for vendor-prefixed webkitAudioContext for broader browser support.
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      // FIX: Cast window to any to allow for vendor-prefixed webkitAudioContext for broader browser support.
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      // On mobile, AudioContext can start in a suspended state. Resume it here to enable audio.
      if (inputAudioContextRef.current.state === 'suspended') {
        await inputAudioContextRef.current.resume();
      }
      if (outputAudioContextRef.current.state === 'suspended') {
        await outputAudioContextRef.current.resume();
      }

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
             if (!inputAudioContextRef.current || !streamRef.current) return;
             const source = inputAudioContextRef.current.createMediaStreamSource(streamRef.current);
             const scriptProcessor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
             scriptProcessorRef.current = scriptProcessor;
             
             scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
               const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
               const pcmBlob = createBlob(inputData);
               sessionPromise.then((session) => {
                 session.sendRealtimeInput({ media: pcmBlob });
               });
             };
             source.connect(scriptProcessor);
             scriptProcessor.connect(inputAudioContextRef.current.destination);

             setIsConnecting(false);
             setIsTranslating(true);
          },
          onmessage: async (message: LiveServerMessage) => {
            let transcriptChanged = false;
            if (message.serverContent?.inputTranscription) {
              const text = message.serverContent.inputTranscription.text;
              inputTranscriptRef.current += text;
              transcriptChanged = true;
            }
            if (message.serverContent?.outputTranscription) {
              const text = message.serverContent.outputTranscription.text;
              outputTranscriptRef.current += text;
              transcriptChanged = true;
            }

            if (transcriptChanged && (inputTranscriptRef.current.trim() || outputTranscriptRef.current.trim())) {
              if (!activeTurnIdRef.current) {
                activeTurnIdRef.current = new Date().toISOString() + Math.random();
              }
              onTurnUpdate({
                id: activeTurnIdRef.current,
                input: inputTranscriptRef.current,
                output: outputTranscriptRef.current,
                sourceLang: sourceLang,
                targetLang: targetLang,
              });
            }

            if (message.serverContent?.turnComplete) {
              if (activeTurnIdRef.current && (inputTranscriptRef.current.trim() || outputTranscriptRef.current.trim())) {
                onTurnUpdate({
                    id: activeTurnIdRef.current,
                    input: inputTranscriptRef.current,
                    output: outputTranscriptRef.current,
                    sourceLang: sourceLang,
                    targetLang: targetLang,
                });
              }
              inputTranscriptRef.current = '';
              outputTranscriptRef.current = '';
              activeTurnIdRef.current = null;
            }

            const base64EncodedAudioString = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64EncodedAudioString && outputAudioContextRef.current) {
              const outputAudioContext = outputAudioContextRef.current;
              nextStartTime.current = Math.max(nextStartTime.current, outputAudioContext.currentTime);
              const audioBuffer = await decodeAudioData(decode(base64EncodedAudioString), outputAudioContext, 24000, 1);
              const sourceNode = outputAudioContext.createBufferSource();
              sourceNode.buffer = audioBuffer;
              sourceNode.connect(outputAudioContext.destination);
              sourceNode.addEventListener('ended', () => {
                sources.delete(sourceNode);
              });
              sourceNode.start(nextStartTime.current);
              nextStartTime.current += audioBuffer.duration;
              sources.add(sourceNode);
            }

             const interrupted = message.serverContent?.interrupted;
              if (interrupted) {
                for (const source of sources.values()) {
                  source.stop();
                  sources.delete(source);
                }
                nextStartTime.current = 0;
              }
          },
          onerror: (e: ErrorEvent) => {
            console.error('Session error:', e);
            setError(`Session error: ${e.message}`);
            stopTranslation();
          },
          onclose: () => {
            stopTranslation();
          },
        },
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: `You are a simultaneous interpreter. As the user speaks in ${sourceLang.name}, you must immediately translate their words into ${targetLang.name} in real-time. Do not wait for them to finish a sentence. Provide the translation as you hear the words. Respond ONLY with the translated text.`,
        },
      });

      sessionPromise.then(session => {
        sessionRef.current = session;
      }).catch(err => {
         console.error("Failed to connect to session", err);
         setError(`Failed to connect: ${err.message}`);
         stopTranslation();
      });

    } catch (err: any) {
      console.error("Failed to start translation", err);
      let errorMessage = err.message;
      if (err.name === 'NotAllowedError') {
          errorMessage = "Permission to use the microphone was denied. Please grant permission in your browser settings.";
      } else if (err.name === 'NotFoundError') {
          errorMessage = "No microphone found. Please connect a microphone to use this feature.";
      }
      setError(`Failed to start: ${errorMessage}`);
      await stopTranslation();
    }
  }, [isTranslating, isConnecting, sourceLang.name, targetLang.name, stopTranslation, onTurnUpdate, sources, sourceLang, targetLang]);

  return { isConnecting, isTranslating, error, startTranslation, stopTranslation };
}