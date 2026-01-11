/**
 * Digital Surveyor AI - Client Wizard
 * Unified 'Green Track' Implementation
 */
import React, { useEffect, useState } from 'react';
import { useClaimStore } from '../../stores/claimStore';
import { SmartCamera } from '../ui/SmartCamera';
import { mockClient } from '../../api/mockClient';
import {
    Home, Droplets, AlertOctagon, Calendar,
    CreditCard, Camera as CameraIcon, FileText, CheckCircle,
    ArrowRight, ArrowLeft, Play, Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// --- Utilities ---
const formatDate = (date: string) => {
    if (!date) return '';
    return new Date(date).toLocaleDateString();
};

// --- Sub-components ---

const Header = () => {
    const { currentStep, prevStep } = useClaimStore();
    const progress = (currentStep / 9) * 100;

    return (
        <div className="fixed top-0 left-0 right-0 bg-white z-40 shadow-sm">
            <div className="flex justify-between items-center p-4">
                <div className="flex items-center gap-3">
                    {currentStep > 0 && (
                        <button onClick={prevStep} className="p-1 rounded-full hover:bg-slate-100 transition">
                            <ArrowLeft size={24} className="text-slate-600" />
                        </button>
                    )}
                    <div className="flex items-center gap-2">
                        <div className="bg-green-600 text-white px-2 py-0.5 rounded font-bold text-sm">DS</div>
                        <span className="font-bold text-slate-800 tracking-tight">DigitalSurveyor</span>
                    </div>
                </div>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                    Step {currentStep}/9
                </div>
            </div>
            <div className="h-1.5 bg-slate-100 w-full">
                <motion.div
                    className="h-full bg-green-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    transition={{ type: 'spring', stiffness: 50, damping: 15 }}
                />
            </div>
        </div>
    );
};

const Layout = ({ children, className = "" }: { children: React.ReactNode, className?: string }) => (
    <div className={`min-h-screen bg-slate-50 pt-24 pb-12 px-6 font-sans text-slate-800 ${className}`}>
        <div className="max-w-md mx-auto">
            {children}
        </div>
    </div>
);

const SafeVideoPlayer = ({ file, className }: { file: File | Blob | null; className?: string }) => {
    const [videoSrc, setVideoSrc] = useState<string | null>(null);

    useEffect(() => {
        if (!file) return;
        const url = URL.createObjectURL(file);
        setVideoSrc(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    if (!videoSrc) return <div className="bg-slate-200 h-48 rounded-xl animate-pulse" />;

    return (
        <video src={videoSrc} controls playsInline className={className || "w-full h-48 bg-black rounded-xl object-contain shadow-lg"} />
    );
};

// --- Step Components ---

const Step0Entry = () => {
    // Step0Entry is now just a transition state. 
    // The AppRouteWrapper handles the actual transition to Step 1.
    return (
        <Layout className="bg-white">
            <div className="flex flex-col items-center justify-center min-h-[70vh] text-center">
                <Loader2 className="w-16 h-16 text-blue-600 animate-spin mb-4" />
                <h1 className="text-3xl font-extrabold text-slate-900 mb-3">Initializing</h1>
                <p className="text-slate-500 text-lg">Your assessment session is loading...</p>
            </div>
        </Layout>
    );
};

const Step1Handshake = () => {
    const { claimData, nextStep } = useClaimStore();
    return (
        <Layout>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mt-6">
                <div className="inline-block p-5 bg-white shadow-xl rounded-3xl mb-10 transform -rotate-2">
                    <Home className="w-12 h-12 text-blue-600" />
                </div>
                <h1 className="text-3xl font-bold mb-4 text-slate-900">
                    Hello {claimData.policyHolderName?.split(' ')[0]},
                </h1>
                <p className="text-slate-500 text-lg mb-10">
                    We're assessing the claim for:<br />
                    <span className="text-slate-900 font-bold block mt-2 text-xl">{claimData.propertyAddress}</span>
                </p>
                <button
                    onClick={nextStep}
                    className="w-full bg-green-600 text-white p-5 rounded-2xl font-bold text-xl shadow-lg hover:bg-green-700 transition"
                >
                    Confirm Address
                </button>
            </motion.div>
        </Layout>
    );
};

const Step2Triage = () => {
    const { updateClaimData, nextStep } = useClaimStore();
    const [safetyBlock, setSafetyBlock] = useState(false);

    const handleSelect = (status: 'active' | 'fixed' | 'old') => {
        updateClaimData({ waterStatus: status });
        if (status === 'active') setSafetyBlock(true);
        else nextStep();
    };

    if (safetyBlock) {
        return (
            <Layout>
                <div className="bg-red-50 p-8 rounded-3xl border border-red-100 text-center animate-pulse-slow">
                    <AlertOctagon className="w-20 h-20 text-red-500 mx-auto mb-6" />
                    <h2 className="text-2xl font-bold text-red-900 mb-4">Safety Warning</h2>
                    <p className="text-red-700 mb-8 leading-relaxed">
                        We cannot proceed while water is actively flowing. Please shut off the main valve and contact emergency services.
                    </p>
                    <button
                        onClick={() => { setSafetyBlock(false); updateClaimData({ waterStatus: 'fixed' }); }}
                        className="text-red-600 font-bold underline"
                    >
                        I've handled the leak
                    </button>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <h2 className="text-2xl font-bold mb-8">What is the situation?</h2>
            <div className="space-y-4">
                {[
                    { id: 'active', label: 'Active Leak', sub: 'Water is currently flowing', icon: <Droplets className="text-blue-500" />, color: 'hover:border-blue-300' },
                    { id: 'fixed', label: 'Fixed / Drying', sub: 'Source stopped, area drying', icon: <CheckCircle className="text-green-500" />, color: 'hover:border-green-300' },
                    { id: 'old', label: 'Old Damage / Mold', sub: 'Visible stains from past leak', icon: <Calendar className="text-slate-500" />, color: 'hover:border-slate-300' }
                ].map(opt => (
                    <button
                        key={opt.id}
                        onClick={() => handleSelect(opt.id as any)}
                        className={`w-full p-6 text-left bg-white border-2 border-slate-100 rounded-3xl flex items-center gap-5 transition-all shadow-sm ${opt.color} hover:shadow-md active:scale-[0.99]`}
                    >
                        <div className="bg-slate-50 p-3 rounded-2xl">{opt.icon}</div>
                        <div>
                            <span className="font-bold text-slate-900 block text-lg">{opt.label}</span>
                            <span className="text-sm text-slate-400">{opt.sub}</span>
                        </div>
                    </button>
                ))}
            </div>
        </Layout>
    );
};

const Step3Details = () => {
    const { claimData, updateClaimData, nextStep } = useClaimStore();
    const canContinue = claimData.occupancy && claimData.ownership && claimData.renovation;

    return (
        <Layout>
            <h2 className="text-2xl font-bold mb-8">Quick Verification</h2>
            <div className="space-y-8">
                <div>
                    <p className="text-slate-500 font-medium mb-4">Is the property currently lived in?</p>
                    <div className="grid grid-cols-2 gap-4">
                        <button
                            className={`p-4 rounded-2xl border-2 font-bold transition ${claimData.occupancy === 'occupied' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-100'}`}
                            onClick={() => updateClaimData({ occupancy: 'occupied' })}
                        >Occupied</button>
                        <button
                            className={`p-4 rounded-2xl border-2 font-bold transition ${claimData.occupancy === 'empty' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-100'}`}
                            onClick={() => updateClaimData({ occupancy: 'empty' })}
                        >Empty 60+ days</button>
                    </div>
                </div>

                <div>
                    <p className="text-slate-500 font-medium mb-4">Are you the owner or tenant?</p>
                    <div className="grid grid-cols-2 gap-4">
                        <button
                            className={`p-4 rounded-2xl border-2 font-bold transition ${claimData.ownership === 'owner' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-slate-100'}`}
                            onClick={() => updateClaimData({ ownership: 'owner' })}
                        >Owner</button>
                        <button
                            className={`p-4 rounded-2xl border-2 font-bold transition ${claimData.ownership === 'tenant' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-slate-100'}`}
                            onClick={() => updateClaimData({ ownership: 'tenant' })}
                        >Tenant</button>
                    </div>
                </div>

                <div>
                    <p className="text-slate-500 font-medium mb-4">Any active renovations?</p>
                    <div className="grid grid-cols-2 gap-4">
                        <button
                            className={`p-4 rounded-2xl border-2 font-bold transition ${claimData.renovation === 'no' ? 'bg-green-600 text-white border-green-600' : 'bg-white border-slate-100'}`}
                            onClick={() => updateClaimData({ renovation: 'no' })}
                        >No</button>
                        <button
                            className={`p-4 rounded-2xl border-2 font-bold transition ${claimData.renovation === 'yes' ? 'bg-green-600 text-white border-green-600' : 'bg-white border-slate-100'}`}
                            onClick={() => updateClaimData({ renovation: 'yes' })}
                        >Yes</button>
                    </div>
                </div>

                <button
                    disabled={!canContinue}
                    onClick={nextStep}
                    className="w-full bg-slate-900 text-white p-5 rounded-2xl font-bold shadow-lg disabled:opacity-50 mt-4"
                >
                    Continue
                </button>
            </div>
        </Layout>
    );
};

const Step4Story = () => {
    const { claimData, updateClaimData, nextStep } = useClaimStore();
    const today = new Date().toISOString().split('T')[0];

    return (
        <Layout>
            <h2 className="text-2xl font-bold mb-8">The Technical Story</h2>
            <div className="space-y-8">
                <div>
                    <p className="text-slate-500 font-medium mb-4">Damage source:</p>
                    <div className="space-y-3">
                        {['pipe', 'rain', 'neighbor'].map(src => (
                            <button
                                key={src}
                                onClick={() => updateClaimData({ technicalSource: src as any })}
                                className={`w-full p-5 text-left rounded-2xl border-2 transition flex items-center justify-between ${claimData.technicalSource === src ? 'bg-blue-50 border-blue-300 text-blue-900' : 'bg-white border-slate-100'}`}
                            >
                                <span className="font-bold capitalize">{src === 'pipe' ? 'Internal Pipe' : src === 'rain' ? 'External / Rain' : 'Neighbor Above'}</span>
                                {claimData.technicalSource === src && <CheckCircle className="w-5 h-5" />}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <p className="text-slate-500 font-medium mb-4">When was it discovered?</p>
                    <input
                        type="date"
                        max={today}
                        className="w-full p-5 border-2 border-slate-100 rounded-2xl outline-none focus:border-blue-500 bg-white shadow-sm font-bold"
                        value={claimData.incidentDate || ''}
                        onChange={(e) => updateClaimData({ incidentDate: e.target.value })}
                    />
                </div>

                <button
                    disabled={!claimData.technicalSource || !claimData.incidentDate}
                    onClick={nextStep}
                    className="w-full bg-slate-900 text-white p-5 rounded-2xl font-bold shadow-lg mt-4 disabled:opacity-50"
                >
                    Continue
                </button>
            </div>
        </Layout>
    );
};

const Step5Prep = () => {
    const { nextStep } = useClaimStore();
    return (
        <Layout>
            <div className="text-center pt-10">
                <div className="relative w-48 h-48 mx-auto mb-10">
                    <div className="absolute inset-0 bg-blue-100 rounded-3xl rotate-6 animate-pulse" />
                    <div className="absolute inset-0 bg-white shadow-xl rounded-3xl flex items-center justify-center border border-slate-100">
                        <CreditCard className="w-20 h-20 text-blue-600" />
                    </div>
                    <div className="absolute -bottom-4 -right-4 bg-green-500 text-white p-4 rounded-2xl shadow-lg border-4 border-white">
                        <CameraIcon size={24} />
                    </div>
                </div>
                <h2 className="text-3xl font-extrabold mb-6">Scale is Critical</h2>
                <p className="text-slate-500 text-lg mb-10 leading-relaxed">
                    Our AI calculates damage area by using a <strong>Credit Card</strong> or <strong>ID card</strong> as a reference.
                </p>
                <div className="bg-white p-6 rounded-3xl border border-slate-100 text-left mb-10 shadow-sm">
                    <p className="font-bold flex items-center gap-2 mb-2"><CheckCircle size={18} className="text-green-500" /> Hold card flat on surface</p>
                    <p className="font-bold flex items-center gap-2"><CheckCircle size={18} className="text-green-500" /> Keep image clear & bright</p>
                </div>
                <button
                    onClick={nextStep}
                    className="w-full bg-blue-600 text-white p-5 rounded-2xl font-bold text-xl shadow-xl hover:bg-blue-700 transition"
                >
                    I have my card, let's go
                </button>
            </div>
        </Layout>
    );
};

const Step6Camera = () => {
    const { mediaFiles, addMediaFile, nextStep, setCameraActive, cameraActive } = useClaimStore();
    const [subStep, setSubStep] = useState<'video' | 'photo'>('video');

    const videoFile = mediaFiles.find(f => f.type === 'video');
    const photoFile = mediaFiles.find(f => f.type === 'image_wide');

    const handleCapture = (blob: Blob) => {
        const id = Math.random().toString(36).substr(2, 9);
        addMediaFile({
            id,
            type: subStep === 'video' ? 'video' : 'image_wide',
            file: blob,
            timestamp: Date.now()
        });
        setCameraActive(false);
    };

    if (cameraActive) {
        return (
            <SmartCamera
                mode={subStep}
                onCapture={handleCapture}
                onClose={() => setCameraActive(false)}
                overlay={
                    <div className="bg-black/60 text-white px-4 py-2 rounded-full font-bold shadow-lg backdrop-blur-md">
                        {subStep === 'video' ? '🔴 Scan the room (5s)' : '📏 Align card with damage'}
                    </div>
                }
            />
        );
    }

    return (
        <Layout>
            <h2 className="text-2xl font-bold mb-8">AI Data Capture</h2>
            <div className="space-y-6">
                <div className={`p-6 bg-white rounded-3xl border-2 transition-all ${videoFile ? 'border-green-500 shadow-md' : 'border-slate-100 shadow-sm'}`}>
                    <div className="flex justify-between items-center mb-4">
                        <span className="font-bold text-slate-900">1. Room Context Video</span>
                        {videoFile && <CheckCircle className="text-green-500" size={20} />}
                    </div>
                    {videoFile ? (
                        <SafeVideoPlayer file={videoFile.file} />
                    ) : (
                        <div className="bg-slate-50 border-2 border-dashed border-slate-200 h-32 rounded-2xl flex items-center justify-center">
                            <button onClick={() => { setSubStep('video'); setCameraActive(true); }} className="flex flex-col items-center gap-2 hover:scale-105 transition">
                                <Play size={24} className="text-blue-500" />
                                <span className="text-sm font-bold text-slate-500">Record 5s Scan</span>
                            </button>
                        </div>
                    )}
                </div>

                <div className={`p-6 bg-white rounded-3xl border-2 transition-all ${photoFile ? 'border-green-500 shadow-md' : 'border-slate-100 shadow-sm'}`}>
                    <div className="flex justify-between items-center mb-4">
                        <span className="font-bold text-slate-900">2. Damage Close-up</span>
                        {photoFile && <CheckCircle className="text-green-500" size={20} />}
                    </div>
                    {photoFile ? (
                        <img src={URL.createObjectURL(photoFile.file)} className="h-48 w-full object-cover rounded-xl shadow-lg border border-slate-100" alt="Close-up" />
                    ) : (
                        <div className="bg-slate-50 border-2 border-dashed border-slate-200 h-32 rounded-2xl flex items-center justify-center">
                            <button
                                disabled={!videoFile}
                                onClick={() => { setSubStep('photo'); setCameraActive(true); }}
                                className="flex flex-col items-center gap-2 disabled:opacity-30 hover:scale-105 transition"
                            >
                                <CameraIcon size={24} className="text-blue-500" />
                                <span className="text-sm font-bold text-slate-500">Take Scaled Photo</span>
                            </button>
                        </div>
                    )}
                </div>

                <button
                    disabled={!videoFile || !photoFile}
                    onClick={nextStep}
                    className="w-full bg-slate-900 text-white p-5 rounded-2xl font-bold shadow-lg mt-4 disabled:opacity-50 active:scale-[0.98] transition"
                >
                    Continue
                </button>
            </div>
        </Layout>
    );
};

const Step7Invoice = () => {
    const { mediaFiles, addMediaFile, removeMediaFile, nextStep } = useClaimStore();
    const invoiceFile = mediaFiles.find(f => f.type === 'document');

    const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files?.[0]) {
            const id = 'invoice-' + Date.now();
            addMediaFile({
                id,
                type: 'document',
                file: e.target.files[0],
                timestamp: Date.now()
            });
        }
    };

    return (
        <Layout>
            <div className="text-center mt-6">
                <div className="bg-blue-50 p-6 rounded-full inline-block mb-10">
                    <FileText className="w-16 h-16 text-blue-600" />
                </div>
                <h2 className="text-3xl font-extrabold mb-4 text-slate-900">Repair Invoice</h2>
                <p className="text-slate-500 text-lg mb-10">Please upload the repair receipt or invoice for verification.</p>

                <div className="space-y-6">
                    <label className={`block p-8 border-2 border-dashed rounded-3xl cursor-pointer transition-all ${invoiceFile ? 'border-green-500 bg-green-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
                        <input type="file" className="hidden" onChange={handleUpload} accept="application/pdf,image/*" />
                        {!invoiceFile ? (
                            <div className="flex flex-col items-center gap-4">
                                <div className="p-4 bg-slate-100 rounded-2xl">
                                    <FileText className="text-slate-400" size={32} />
                                </div>
                                <span className="font-bold text-slate-700">Choose File or Photo</span>
                                <span className="text-xs text-slate-400 uppercase tracking-widest font-black">PDF / JPG / PNG</span>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-3">
                                <div className="p-4 bg-green-100 rounded-full">
                                    <CheckCircle className="text-green-600" size={32} />
                                </div>
                                <span className="font-bold text-green-900 break-all">
                                    {'name' in invoiceFile.file ? invoiceFile.file.name : 'Uploaded Document'}
                                </span>
                                <button onClick={(e) => { e.preventDefault(); removeMediaFile(invoiceFile.id); }} className="text-slate-500 text-sm font-bold underline">Change file</button>
                            </div>
                        )}
                    </label>

                    <button
                        disabled={!invoiceFile}
                        onClick={nextStep}
                        className="w-full bg-slate-900 text-white p-5 rounded-2xl font-bold text-xl shadow-xl disabled:opacity-50 active:scale-[0.98] transition"
                    >
                        Review Report
                    </button>
                </div>
            </div>
        </Layout>
    );
};

const Step8Summary = () => {
    const { claimData, mediaFiles, nextStep, updateClaimData } = useClaimStore();
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async () => {
        if (!claimData.agreedToTerms) return alert("Please confirm the digital signature.");
        setSubmitting(true);
        try {
            // 1. Update Triage
            await mockClient.updateTriage({
                claim_id: claimData.claimId!,
                water_status: claimData.waterStatus,
                occupancy: claimData.occupancy,
                ownership: claimData.ownership,
                renovation: claimData.renovation,
                technical_source: claimData.technicalSource,
                incident_date: claimData.incidentDate,
                agreed_to_terms: claimData.agreedToTerms
            });

            // 2. Upload Media
            for (const media of mediaFiles) {
                const fd = new FormData();
                fd.append('claim_id', claimData.claimId!);
                fd.append('media_type', media.type);
                // Fix: Use original filename to preserve extension (e.g. .pdf), fallback for captured blobs
                let filename: string;
                if (media.file instanceof File) {
                    filename = media.file.name;
                } else {
                    const ext = media.type === 'video' ? 'mp4' : 'jpg';
                    filename = `capture-${Date.now()}.${ext}`;
                }
                fd.append('file', media.file, filename);
                fd.append('media_metadata', JSON.stringify({
                    timestamp: media.timestamp,
                    system: 'DigitalSurveyor AI v2.1'
                }));
                await mockClient.uploadMedia(fd);
            }

            nextStep();
        } catch (e) {
            console.error(e);
            alert("Upload failed. Please check connection.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Layout>
            <h2 className="text-2xl font-bold mb-8 text-center uppercase tracking-widest text-slate-400">Final Review</h2>

            <div className="bg-white rounded-3xl p-6 shadow-xl border border-slate-100 mb-8 space-y-6">
                <div className="flex items-center justify-between border-b border-slate-50 pb-4">
                    <span className="text-xs font-bold text-slate-400 uppercase">Policyholder</span>
                    <span className="font-bold">{claimData.policyHolderName}</span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-50 pb-4">
                    <span className="text-xs font-bold text-slate-400 uppercase">Incident Date</span>
                    <span className="font-bold">{formatDate(claimData.incidentDate!)}</span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-50 pb-4">
                    <span className="text-xs font-bold text-slate-400 uppercase">Source</span>
                    <span className="font-bold capitalize">{claimData.technicalSource}</span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                    {mediaFiles.map(m => (
                        <div key={m.id} className="aspect-square bg-slate-50 rounded-2xl flex items-center justify-center overflow-hidden border border-slate-100 shadow-sm relative">
                            {m.type === 'video' ? <Play size={20} className="text-blue-500" /> : <CameraIcon size={20} className="text-slate-400" />}
                            <div className="absolute bottom-1 right-1 bg-slate-200/50 px-1 rounded text-[8px] font-bold text-slate-500 uppercase">{m.type.split('_')[1] || m.type}</div>
                        </div>
                    ))}
                </div>
            </div>

            <label className="flex items-start gap-4 p-6 bg-green-50/50 rounded-3xl mb-8 cursor-pointer border-2 border-green-100 shadow-sm">
                <input
                    type="checkbox"
                    className="mt-1 w-6 h-6 rounded-lg text-green-600 border-green-200 focus:ring-green-500"
                    checked={claimData.agreedToTerms || false}
                    onChange={(e) => updateClaimData({ agreedToTerms: e.target.checked })}
                />
                <span className="text-sm font-bold text-green-900 leading-relaxed">
                    I declare that all information provided is accurate and represents the current state of my property.
                </span>
            </label>

            <button
                onClick={handleSubmit}
                disabled={submitting || !claimData.agreedToTerms}
                className="w-full bg-green-600 text-white p-5 rounded-2xl font-bold text-xl shadow-xl flex items-center justify-center gap-3 disabled:opacity-50 active:scale-[0.98] transition-all"
            >
                {submitting ? "Processing Report..." : "Submit to Insurance"}
                {!submitting && <ArrowRight size={24} />}
            </button>
        </Layout>
    );
};

const Step9Success = () => {
    return (
        <Layout className="bg-white">
            <div className="flex flex-col items-center justify-center min-h-[70vh] text-center">
                <div className="mb-10 p-8 bg-green-100 rounded-full animate-bounce">
                    <CheckCircle className="w-20 h-20 text-green-600" />
                </div>
                <h1 className="text-4xl font-black text-slate-900 mb-4 tracking-tighter">Report Filed</h1>
                <p className="text-slate-500 text-xl mb-10 leading-relaxed max-w-xs mx-auto">
                    Digital assessment successful. Your claim is now being analyzed by our AI agents.
                </p>
                <div className="p-6 bg-slate-100 rounded-3xl border border-slate-200 w-full mb-10 shadow-inner">
                    <span className="text-xs font-black text-slate-400 block mb-2 uppercase tracking-widest">Reference Number</span>
                    <span className="text-2xl font-mono font-black text-slate-900 tracking-tighter">DS-2024-OX928</span>
                </div>
                <button
                    onClick={() => window.location.reload()}
                    className="bg-slate-900 text-white px-8 py-4 rounded-2xl font-bold text-lg hover:scale-105 transition active:scale-95 shadow-lg"
                >
                    Close & Finish
                </button>
            </div>
        </Layout>
    );
};

// --- Main Wizard Component ---

export const Wizard = () => {
    const { currentStep } = useClaimStore();

    const renderStep = () => {
        switch (currentStep) {
            case 0: return <Step0Entry />;
            case 1: return <Step1Handshake />;
            case 2: return <Step2Triage />;
            case 3: return <Step3Details />;
            case 4: return <Step4Story />;
            case 5: return <Step5Prep />;
            case 6: return <Step6Camera />;
            case 7: return <Step7Invoice />;
            case 8: return <Step8Summary />;
            case 9: return <Step9Success />;
            default: return <Step0Entry />;
        }
    };

    return (
        <div className="antialiased select-none touch-pan-y overflow-x-hidden bg-slate-50">
            <AnimatePresence mode="wait">
                <Header key="header" />
                <motion.div
                    key={currentStep}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                >
                    {renderStep()}
                </motion.div>
            </AnimatePresence>
        </div>
    );
};
