import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI } from '@google/genai';
import type { LanguageOption } from '../types.ts';
import CameraIcon from './icons/CameraIcon.tsx';

interface CameraTranslatorProps {
  sourceLang: LanguageOption;
  targetLang: LanguageOption;
}

const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = (reader.result as string).split(',')[1];
        resolve(base64String);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
};

const CameraTranslator: React.FC<CameraTranslatorProps> = ({ sourceLang, targetLang }) => {
    const [view, setView] = useState<'camera' | 'preview' | 'loading' | 'result'>('camera');
    const [error, setError] = useState<string | null>(null);
    const [capturedImage, setCapturedImage] = useState<{data: string; mimeType: string} | null>(null);
    const [resultText, setResultText] = useState<string | null>(null);
  
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const stopCamera = useCallback(() => {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
          streamRef.current = null;
        }
    }, []);

    const startCamera = useCallback(async () => {
        stopCamera(); 
        setError(null);
        try {
          if (navigator.permissions) {
            const permission = await navigator.permissions.query({ name: 'camera' as PermissionName });
            if (permission.state === 'denied') {
              setError("Camera permission denied. Please enable it in your browser settings to use this feature.");
              return;
            }
          }

          const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
          streamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        } catch (err: any) {
          console.error("Error accessing camera:", err);
          let errorMessage = err.message;
          if (err.name === 'NotAllowedError') {
              errorMessage = "Permission to use the camera was denied. Please grant permission in your browser settings.";
          } else if (err.name === 'NotFoundError') {
              errorMessage = "No camera found. Please connect a camera to use this feature.";
          }
          setError(`Could not access camera: ${errorMessage}`);
        }
    }, [stopCamera]);
  
    useEffect(() => {
      if (view === 'camera') {
        startCamera();
      }
      return () => {
        stopCamera();
      };
    }, [view, startCamera, stopCamera]);

    const handleCaptureAndTranslate = async () => {
        if (!videoRef.current || !canvasRef.current) return;
        
        const video = videoRef.current;
        const canvas = canvasRef.current;

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        const context = canvas.getContext('2d');
        if (!context) return;
        
        context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
        
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
            
        if (!blob) {
            setError("Failed to capture image.");
            return;
        }

        const base64Data = await blobToBase64(blob);
        const imageData = { data: base64Data, mimeType: blob.type };
        
        setCapturedImage(imageData);
        stopCamera();
        setView('loading');
        setError(null);
        setResultText(null);

        try {
            if (!process.env.API_KEY) {
              throw new Error("API_KEY environment variable not set.");
            }
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

            const imagePart = {
                inlineData: imageData
            };
            const textPart = { text: `Translate the text in this image from ${sourceLang.name} to ${targetLang.name}` };

            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts: [imagePart, textPart] },
            });
            
            setResultText(response.text);
            setView('result');

        } catch (err: any) {
            console.error("Gemini API error:", err);
            setError(`Translation failed: ${err.message}. Please try again.`);
            setView('preview'); // Go to preview state on error
        }
    };

    const handleRetake = () => {
        setCapturedImage(null);
        setResultText(null);
        setError(null);
        setView('camera');
    };

    return (
        <div className="flex flex-col flex-1">
            <div className="relative flex-1 bg-black flex items-center justify-center overflow-hidden">
                {view === 'camera' && !error && (
                    <video ref={videoRef} autoPlay playsInline className="w-full h-full object-contain" />
                )}
                {capturedImage && (
                    <img 
                        src={`data:${capturedImage.mimeType};base64,${capturedImage.data}`} 
                        alt="Captured"
                        className="w-full h-full object-contain"
                    />
                )}
                
                {view === 'camera' && error && (
                    <div className="p-4 text-center text-[var(--muted-foreground)]">
                        <CameraIcon className="w-16 h-16 mx-auto mb-4 text-gray-500" />
                        <p>{error}</p>
                    </div>
                )}

                {view === 'loading' && (
                    <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center text-white">
                         <svg className="animate-spin h-10 w-10 text-white mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <p className="text-lg">Translating...</p>
                    </div>
                )}

                {view === 'result' && resultText && (
                    <div className="absolute bottom-0 left-0 right-0 bg-black/70 p-4 backdrop-blur-sm">
                        <p className="text-sm font-semibold text-gray-300 mb-1">{targetLang.name} Translation</p>
                        <p className="text-white text-lg">{resultText}</p>
                    </div>
                )}
                 <canvas ref={canvasRef} className="hidden"></canvas>
            </div>
            
            {view === 'preview' && error && (
                 <div className="m-4 p-3 bg-[var(--error-background)] border border-[var(--error-border)] rounded-lg text-[var(--error)] text-center">
                    <strong>Error:</strong> {error}
                </div>
            )}

            <footer className="flex items-center justify-center border-t border-[var(--border)] p-4 h-[112px]">
                {view === 'camera' && (
                    <button
                        onClick={handleCaptureAndTranslate}
                        disabled={!!error}
                        className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-gray-800 transition-transform duration-200 ease-in-out hover:scale-110 focus:outline-none focus:ring-4 focus:ring-white/50 disabled:bg-gray-500 disabled:scale-100 disabled:cursor-not-allowed"
                        aria-label="Capture and Translate"
                    >
                       <CameraIcon className="h-10 w-10" />
                    </button>
                )}
                {view === 'preview' && (
                     <button
                        onClick={handleRetake}
                        className="px-6 py-3 rounded-full bg-gray-600 text-white font-semibold transition-colors hover:bg-gray-500"
                    >
                        Try Again
                    </button>
                )}
                {(view === 'result' || view === 'loading') && (
                     <button
                        onClick={handleRetake}
                        disabled={view === 'loading'}
                        className="px-6 py-3 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold transition-colors hover:bg-[var(--primary-hover)] disabled:bg-gray-500 disabled:cursor-wait"
                    >
                        {view === 'loading' ? 'Translating...' : 'Translate Another'}
                    </button>
                )}
            </footer>
        </div>
    );
};

export default CameraTranslator;