/**
 * SmartCamera Component - AR-Enhanced Camera with Overlay
 * Digital Surveyor AI - Client
 */
import React, { useRef, useState, useEffect, useCallback } from 'react';
import Webcam from 'react-webcam';
import { CameraIcon, XIcon, RefreshCwIcon } from 'lucide-react';

interface SmartCameraProps {
    mode: 'photo' | 'video';
    onCapture: (file: Blob) => void;
    onClose: () => void;
    overlay?: React.ReactNode;
}

interface DeviceOrientation {
    alpha: number | null; // Z-axis (compass)
    beta: number | null;  // X-axis (front-to-back tilt)
    gamma: number | null; // Y-axis (left-to-right tilt)
}

export const SmartCamera: React.FC<SmartCameraProps> = ({
    mode,
    onCapture,
    onClose,
    overlay
}) => {
    const webcamRef = useRef<Webcam>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<BlobPart[]>([]);

    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [orientation, setOrientation] = useState<DeviceOrientation>({
        alpha: null,
        beta: null,
        gamma: null
    });
    const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');

    // Device Orientation Listener
    useEffect(() => {
        const handleOrientation = (event: DeviceOrientationEvent) => {
            setOrientation({
                alpha: event.alpha, // Compass direction (0-360)
                beta: event.beta,   // Front-back tilt (-180 to 180)
                gamma: event.gamma  // Left-right tilt (-90 to 90)
            });
        };

        // Request permission for iOS 13+
        if (typeof (DeviceOrientationEvent as any).requestPermission === 'function') {
            (DeviceOrientationEvent as any).requestPermission()
                .then((permissionState: string) => {
                    if (permissionState === 'granted') {
                        window.addEventListener('deviceorientation', handleOrientation);
                    }
                })
                .catch(console.error);
        } else {
            // Non-iOS devices
            window.addEventListener('deviceorientation', handleOrientation);
        }

        return () => {
            window.removeEventListener('deviceorientation', handleOrientation);
        };
    }, []);

    // Recording Timer
    useEffect(() => {
        let interval: number;

        if (isRecording) {
            interval = setInterval(() => {
                setRecordingTime(prev => prev + 1);
            }, 1000);
        } else {
            setRecordingTime(0);
        }

        return () => clearInterval(interval);
    }, [isRecording]);

    // Photo Capture
    const capturePhoto = useCallback(() => {
        const imageSrc = webcamRef.current?.getScreenshot();

        if (imageSrc) {
            // Convert base64 to Blob
            fetch(imageSrc)
                .then(res => res.blob())
                .then(blob => {
                    onCapture(blob);
                });
        }
    }, [onCapture]);

    // Video Recording
    const startRecording = useCallback(() => {
        if (!webcamRef.current?.stream) return;

        chunksRef.current = [];

        const mediaRecorder = new MediaRecorder(webcamRef.current.stream, {
            mimeType: 'video/webm;codecs=vp9'
        });

        mediaRecorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) {
                chunksRef.current.push(event.data);
            }
        };

        mediaRecorder.onstop = () => {
            const blob = new Blob(chunksRef.current, { type: 'video/webm' });
            onCapture(blob);
        };

        mediaRecorderRef.current = mediaRecorder;
        mediaRecorder.start();
        setIsRecording(true);
    }, [onCapture]);

    const stopRecording = useCallback(() => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
        }
    }, [isRecording]);

    // Calculate level indicator rotation
    const getLevelRotation = () => {
        if (orientation.gamma === null) return 0;
        // Clamp rotation to prevent extreme angles
        return Math.max(-45, Math.min(45, orientation.gamma));
    };

    // Check if device is level (within tolerance)
    const isLevel = () => {
        if (orientation.beta === null || orientation.gamma === null) return false;
        return Math.abs(orientation.gamma) < 5 && Math.abs(orientation.beta - 90) < 10;
    };

    return (
        <div className="fixed inset-0 z-50 bg-black">
            {/* Webcam */}
            <Webcam
                ref={webcamRef}
                audio={mode === 'video'}
                screenshotFormat="image/jpeg"
                videoConstraints={{
                    facingMode,
                    width: { ideal: 1920 },
                    height: { ideal: 1080 }
                }}
                className="absolute inset-0 w-full h-full object-cover"
            />

            {/* AR Overlay */}
            <div className="absolute inset-0 pointer-events-none">
                {/* Credit Card Outline - Guide for Reference Object */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                    <div
                        className="border-4 border-yellow-400 border-dashed rounded-lg shadow-2xl"
                        style={{
                            width: '340px',  // ~8.5cm scaled
                            height: '215px', // ~5.4cm scaled
                        }}
                    >
                        <div className="absolute inset-0 flex items-center justify-center">
                            <div className="bg-black/60 text-yellow-400 px-4 py-2 rounded-full text-sm font-bold backdrop-blur-sm">
                                📏 Place Credit Card Here
                            </div>
                        </div>
                    </div>
                </div>

                {/* Device Level Indicator */}
                <div className="absolute top-8 left-1/2 -translate-x-1/2">
                    <div className="bg-black/80 rounded-full px-6 py-4 backdrop-blur-sm">
                        {/* Leveler */}
                        <div className="relative w-48 h-2 bg-gray-700 rounded-full overflow-hidden">
                            <div
                                className={`absolute top-0 h-full w-1 transition-all duration-100 ${isLevel() ? 'bg-green-400' : 'bg-yellow-400'
                                    }`}
                                style={{
                                    left: '50%',
                                    transform: `translateX(${getLevelRotation() * 2}px)`
                                }}
                            />
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 h-full w-0.5 bg-white/50" />
                        </div>

                        {/* Level Status */}
                        <div className="text-center mt-2 text-xs font-bold">
                            {isLevel() ? (
                                <span className="text-green-400">✓ LEVEL</span>
                            ) : (
                                <span className="text-yellow-400">Tilt phone to level</span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Custom Overlay from Props */}
                {overlay && (
                    <div className="absolute top-24 left-1/2 -translate-x-1/2">
                        {overlay}
                    </div>
                )}

                {/* Recording Indicator */}
                {isRecording && (
                    <div className="absolute top-4 left-4 flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-full animate-pulse">
                        <div className="w-3 h-3 bg-white rounded-full" />
                        <span className="font-mono font-bold">{recordingTime}s</span>
                    </div>
                )}
            </div>

            {/* Controls */}
            <div className="absolute bottom-0 left-0 right-0 pb-8 pt-4 bg-gradient-to-t from-black/90 to-transparent pointer-events-auto">
                <div className="flex items-center justify-center gap-8">
                    {/* Close Button */}
                    <button
                        onClick={onClose}
                        className="w-14 h-14 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center hover:bg-white/30 transition"
                    >
                        <XIcon className="w-6 h-6 text-white" />
                    </button>

                    {/* Capture/Record Button */}
                    {mode === 'photo' ? (
                        <button
                            onClick={capturePhoto}
                            className="w-20 h-20 rounded-full bg-white border-4 border-gray-300 hover:scale-110 transition-transform active:scale-95 shadow-2xl"
                        >
                            <div className="w-full h-full rounded-full bg-white flex items-center justify-center">
                                <CameraIcon className="w-8 h-8 text-gray-800" />
                            </div>
                        </button>
                    ) : (
                        <button
                            onClick={isRecording ? stopRecording : startRecording}
                            className={`w-20 h-20 rounded-full border-4 ${isRecording
                                ? 'border-red-500 bg-red-600'
                                : 'border-white bg-red-500'
                                } hover:scale-110 transition-transform active:scale-95 shadow-2xl`}
                        >
                            {isRecording ? (
                                <div className="w-full h-full flex items-center justify-center">
                                    <div className="w-8 h-8 bg-white rounded" />
                                </div>
                            ) : (
                                <div className="w-full h-full rounded-full bg-red-600" />
                            )}
                        </button>
                    )}

                    {/* Flip Camera Button */}
                    <button
                        onClick={() => setFacingMode(prev => prev === 'user' ? 'environment' : 'user')}
                        className="w-14 h-14 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center hover:bg-white/30 transition"
                    >
                        <RefreshCwIcon className="w-6 h-6 text-white" />
                    </button>
                </div>
            </div>
        </div>
    );
};
