import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useSearchParams } from 'react-router-dom';
import { Dashboard } from './pages/Dashboard';
import { Wizard } from './components/wizard/Wizard';
import { useClaimStore } from './stores/claimStore.ts';
import { mockClient } from './api/mockClient';
import { ShieldAlert, Loader2 } from 'lucide-react';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

const AppRouteWrapper = () => {
    const { setCurrentStep, updateClaimData } = useClaimStore();
    const [searchParams] = useSearchParams();
    const [isChecking, setIsChecking] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const checkAccess = async () => {
            const tokenFromUrl = searchParams.get('t');
            const tokenFromStorage = localStorage.getItem('claim_token');
            const token = tokenFromUrl || tokenFromStorage;

            if (!token) {
                setError("access_denied");
                setIsChecking(false);
                return;
            }

            try {
                setIsChecking(true);
                const data = await mockClient.validateToken(token);

                // Persist & Hydrate
                localStorage.setItem('claim_token', token);
                updateClaimData({
                    token: token,
                    claimId: data.claim_id,
                    externalId: data.external_id,
                    policyHolderName: data.policy_holder_name,
                    propertyAddress: data.property_address,
                    deductibleAmount: data.deductible_amount
                });

                // If we're at step 0 (Entry), auto-jump to step 1 (Handshake)
                setCurrentStep(1);
                setIsChecking(false);
            } catch (err) {
                console.error("Token verification failed:", err);
                localStorage.removeItem('claim_token');
                setError("invalid_token");
                setIsChecking(false);
            }
        };

        checkAccess();
    }, [searchParams]);

    if (isChecking) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
                <Loader2 className="w-12 h-12 text-blue-600 animate-spin mb-4" />
                <h2 className="text-xl font-bold text-slate-800">Verifying Access...</h2>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
                <div className="bg-white p-10 rounded-[3rem] shadow-2xl max-w-md w-full border border-red-50">
                    <div className="w-24 h-24 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-8">
                        <ShieldAlert className="w-12 h-12 text-red-500" />
                    </div>
                    <h1 className="text-3xl font-black text-slate-900 mb-4">Unauthorized</h1>
                    <p className="text-slate-600 mb-10 text-lg leading-relaxed">
                        {error === "access_denied"
                            ? "A secure access token is required to enter the wizard."
                            : "Your access link is invalid or has expired."}
                    </p>
                    <div className="p-5 bg-slate-900 text-white rounded-2xl font-bold uppercase tracking-widest text-xs">
                        {error === "access_denied" ? "MAGIC LINK REQUIRED" : "INVALID TOKEN"}
                    </div>
                </div>
            </div>
        );
    }

    return <Wizard />;
};

function App() {
    return (
        <BrowserRouter>
            <ErrorBoundary>
                <Routes>
                    <Route path="/" element={<AppRouteWrapper />} />
                    <Route path="/start" element={<AppRouteWrapper />} />
                    <Route path="/wizard" element={<AppRouteWrapper />} />
                    <Route path="/admin" element={<Dashboard />} />
                </Routes>
            </ErrorBoundary>
        </BrowserRouter>
    );
}

export default App;
