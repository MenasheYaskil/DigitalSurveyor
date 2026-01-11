import { useEffect, useState } from 'react';
import { mockClient } from '../api/mockClient';
import axios from 'axios';
import {
    Activity, LayoutDashboard, FileText, CheckCircle, X,
    Search, Bell, ChevronRight,
    MapPin, Calendar, DollarSign, Eye, Trash2,
    Download, Play
} from 'lucide-react';

// Use relative paths to allow Vite Proxy to forward requests
const API_BASE_URL = '';

interface Claim {
    id: string;
    external_id: string;
    token?: string;
    policy_holder_name: string;
    property_address: string;
    status: string;
    risk_score?: number;
    deductible_amount: number;
    created_at: string;
    media: {
        file_url: string;
        media_type: string;
        media_metadata?: any;
    }[];
    total_estimated_cost: number;
}

export const Dashboard = () => {
    const [claims, setClaims] = useState<Claim[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    // Modals
    const [selectedClaim, setSelectedClaim] = useState<Claim | null>(null);
    const [selectedMedia, setSelectedMedia] = useState<{ url: string, type: string } | null>(null);
    const [showCreateModal, setShowCreateModal] = useState(false);

    // Create Form State
    const [newClaimData, setNewClaimData] = useState({
        policy_holder_name: '',
        property_address: '',
        deductible_amount: 1500
    });
    const [createdLink, setCreatedLink] = useState<string | null>(null);

    useEffect(() => {
        fetchClaims();
    }, []);

    const fetchClaims = async () => {
        try {
            setLoading(true);
            const res = await mockClient.getClaims();
            setClaims(res.claims);
        } catch (error) {
            console.error("Failed to fetch claims", error);
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteClaim = async (claimId: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm('האם אתה בטוח שברצונך למחוק דוח זה? פעולה זו היא בלתי הפיכה.')) return;

        try {
            await axios.delete(`${API_BASE_URL}/api/claims/${claimId}`);
            setClaims(prev => prev.filter(c => c.id !== claimId));
            if (selectedClaim?.id === claimId) setSelectedClaim(null);
        } catch (error) {
            alert('שגיאה במחיקת הדוח');
        }
    };

    const handleCreateClaim = async () => {
        try {
            const response = await axios.post(`${API_BASE_URL}/api/auth/create-access-link`, newClaimData);
            setCreatedLink(response.data.access_link);
            fetchClaims();
        } catch (error) {
            alert('שגיאה ביצירת דוח חדש');
        }
    };

    // Filter logic
    const filteredClaims = claims.filter(claim => {
        const matchesSearch = claim.policy_holder_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            claim.external_id.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = statusFilter === 'all' || claim.status === statusFilter;
        return matchesSearch && matchesStatus;
    });

    const activeCount = claims.filter(c => c.status !== 'closed' && c.status !== 'rejected').length;
    const totalExposure = claims.reduce((acc, c) => acc + (c.total_estimated_cost || 0), 0);

    return (
        <div className="flex h-screen bg-[#F4F7FC] font-sans text-slate-900 overflow-hidden">
            {/* Sidebar - Corporate Style */}
            <aside className="w-72 bg-[#0F172A] text-white flex flex-col shadow-2xl z-20 hidden lg:flex">
                <div className="p-8 pb-4">
                    <div className="flex items-center gap-3">
                        <div className="bg-blue-600 p-2 rounded-lg">
                            <Activity size={24} className="text-white" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold tracking-tight">DigitalSurveyor</h1>
                            <p className="text-xs text-slate-400">Enterprise Edition</p>
                        </div>
                    </div>
                </div>

                <nav className="flex-1 px-4 mt-8 space-y-2">
                    <NavItem icon={<LayoutDashboard size={20} />} label="סקירה כללית" active />
                    <NavItem icon={<FileText size={20} />} label="כל הדוחות" />
                    <NavItem icon={<CheckCircle size={20} />} label="דוחות מאושרים" />
                    <NavItem icon={<Activity size={20} />} label="ניתוח סיכונים" />
                </nav>

                <div className="p-4 border-t border-slate-800">
                    <div className="flex items-center gap-3 px-4 py-3 bg-slate-800/50 rounded-xl">
                        <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center font-bold">AD</div>
                        <div>
                            <p className="text-sm font-medium">Admin User</p>
                            <p className="text-xs text-slate-400">Senior Adjuster</p>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 flex flex-col relative overflow-hidden">
                {/* Header */}
                <header className="h-20 bg-white border-b border-slate-200 flex items-center justify-between px-8 shadow-sm z-10">
                    <div className="flex items-center gap-4 flex-1">
                        <div className="relative w-96">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                            <input
                                type="text"
                                placeholder="חיפוש לפי שם מבוטח או מספר דוח..."
                                className="w-full pl-10 pr-4 py-2.5 bg-slate-100 border-none rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:bg-white transition text-sm text-right"
                                style={{ direction: 'rtl' }}
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-6">
                        <button className="relative p-2 text-slate-400 hover:text-slate-600 transition">
                            <Bell size={20} />
                            <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
                        </button>
                        <button
                            onClick={() => setShowCreateModal(true)}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-xl font-medium shadow-lg shadow-blue-200 transition flex items-center gap-2"
                        >
                            <span>+</span> דוח חדש
                        </button>
                    </div>
                </header>

                {/* Dashboard View */}
                <div className="flex-1 overflow-y-auto p-8 scrollbar-thin">
                    {/* KPI Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8" style={{ direction: 'rtl' }}>
                        <KPICard title="סה״כ דוחות פעילים" value={activeCount} icon={<FileText className="text-blue-600" />} trend="+12%" />
                        <KPICard title="חשיפה כוללת" value={`₪${totalExposure.toLocaleString()}`} icon={<DollarSign className="text-green-600" />} trend="+5%" positive />
                        <KPICard title="דוחות בסיכון גבוה" value="3" icon={<Activity className="text-red-500" />} trend="-2%" negative />
                        <KPICard title="זמן טיפול ממוצע" value="2.4 ימים" icon={<Calendar className="text-purple-600" />} />
                    </div>

                    {/* Claims Table */}
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="px-8 py-6 border-b border-slate-100 flex justify-between items-center" style={{ direction: 'rtl' }}>
                            <h2 className="text-lg font-bold text-slate-800">דוחות אחרונים</h2>
                            <div className="flex gap-2">
                                <FilterButton active={statusFilter === 'all'} onClick={() => setStatusFilter('all')} label="הכל" />
                                <FilterButton active={statusFilter === 'draft'} onClick={() => setStatusFilter('draft')} label="טיוטה" />
                                <FilterButton active={statusFilter === 'submitted'} onClick={() => setStatusFilter('submitted')} label="הוגש" />
                            </div>
                        </div>

                        {loading ? (
                            <div className="p-12 text-center text-slate-400">Loading claims data...</div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left bg-white" style={{ direction: 'rtl' }}>
                                    <thead className="bg-slate-50 text-xs font-bold text-slate-500 uppercase tracking-wider">
                                        <tr>
                                            <th className="px-8 py-4 text-right">מזהה דוח</th>
                                            <th className="px-8 py-4 text-right">מבוטח</th>
                                            <th className="px-8 py-4 text-right">כתובת</th>
                                            <th className="px-8 py-4 text-right">תאריך</th>
                                            <th className="px-8 py-4 text-right">אומדן נזק</th>
                                            <th className="px-8 py-4 text-right">סטטוס</th>
                                            <th className="px-8 py-4 text-right">פעולות</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filteredClaims.map((claim) => (
                                            <tr
                                                key={claim.id}
                                                onClick={() => setSelectedClaim(claim)}
                                                className="hover:bg-blue-50/50 transition cursor-pointer group whitespace-nowrap"
                                            >
                                                <td className="px-8 py-4">
                                                    <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded">{claim.external_id}</span>
                                                </td>
                                                <td className="px-8 py-4">
                                                    <div className="font-bold text-slate-900">{claim.policy_holder_name}</div>
                                                </td>
                                                <td className="px-8 py-4">
                                                    <div className="text-sm text-slate-600 flex items-center gap-1">
                                                        <MapPin size={12} />
                                                        <span className="truncate max-w-[200px]" title={claim.property_address}>{claim.property_address}</span>
                                                    </div>
                                                </td>
                                                <td className="px-8 py-4">
                                                    <div className="text-sm text-slate-500">{new Date(claim.created_at).toLocaleDateString('he-IL')}</div>
                                                </td>
                                                <td className="px-8 py-4">
                                                    <div className="font-bold text-slate-900">₪{claim.total_estimated_cost.toLocaleString()}</div>
                                                </td>
                                                <td className="px-8 py-4">
                                                    <StatusBadge status={claim.status} />
                                                </td>
                                                <td className="px-8 py-4">
                                                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition">
                                                        <button
                                                            onClick={(e) => handleDeleteClaim(claim.id, e)}
                                                            className="p-2 hover:bg-red-100 text-red-500 rounded-lg transition"
                                                            title="מחק דוח"
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                        <div className="p-2 hover:bg-blue-100 text-blue-600 rounded-lg transition">
                                                            <ChevronRight size={16} className="rotate-180" />
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            </main>

            {/* --- Modals --- */}
            {selectedClaim && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex justify-end" onClick={(e) => { e.stopPropagation(); }}>
                    <div className="absolute inset-0" onClick={() => setSelectedClaim(null)}></div>
                    <div className="relative w-full max-w-4xl bg-white h-full shadow-2xl p-0 flex flex-col animate-in slide-in-from-right duration-300">
                        {/* Header */}
                        <div className="p-8 border-b border-slate-100 flex justify-between items-start bg-slate-50" style={{ direction: 'rtl' }}>
                            <div>
                                <h2 className="text-2xl font-bold text-slate-900 mb-1">{selectedClaim.policy_holder_name}</h2>
                                <div className="flex items-center gap-3 text-sm text-slate-500">
                                    <span className="font-mono">{selectedClaim.external_id}</span>
                                    <span>•</span>
                                    <span>{selectedClaim.property_address}</span>
                                </div>
                            </div>
                            <button onClick={() => setSelectedClaim(null)} className="p-2 hover:bg-slate-200 rounded-full transition absolute left-8 top-8">
                                <X size={24} className="text-slate-500" />
                            </button>
                        </div>

                        {/* Scrolling Content */}
                        <div className="flex-1 overflow-y-auto p-8" style={{ direction: 'rtl' }}>
                            {/* Summary Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                                <DetailCard label="השתתפות עצמית" value={`₪${selectedClaim.deductible_amount.toLocaleString()}`} />
                                <DetailCard label="אומדן נזק (AI)" value={`₪${selectedClaim.total_estimated_cost.toLocaleString()}`} highlight />
                                <DetailCard label="סיכון" value={`${((selectedClaim.risk_score || 0) * 100).toFixed(0)}%`} danger={(selectedClaim.risk_score || 0) > 0.5} />
                            </div>

                            {/* Triage Data */}
                            <SectionTitle title="נתוני סקר ראשוני" />
                            {selectedClaim.media && selectedClaim.media.length > 0 && selectedClaim.media[0].media_metadata && (
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
                                    {Object.entries(selectedClaim.media[0].media_metadata).map(([key, value]) => (
                                        <div key={key} className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                                            <span className="text-xs font-bold text-slate-400 block mb-1 uppercase">{key.replace(/_/g, ' ')}</span>
                                            <span className="text-sm font-medium text-slate-800">{String(value)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Media Gallery */}
                            <SectionTitle title="קבצים ומדיה" count={selectedClaim.media?.length || 0} />
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                {selectedClaim.media.map((media, idx) => {
                                    const isVideo = media.media_type.toLowerCase().includes('video');
                                    const isDoc = media.media_type.toLowerCase().includes('document');

                                    return (
                                        <div
                                            key={idx}
                                            onClick={() => setSelectedMedia({ url: `${API_BASE_URL}${media.file_url}`, type: isVideo ? 'video' : isDoc ? 'document' : 'image' })}
                                            className="group relative aspect-square bg-slate-100 rounded-xl overflow-hidden border border-slate-200 cursor-pointer hover:shadow-lg transition"
                                        >
                                            {isVideo ? (
                                                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-white">
                                                    <Play size={32} />
                                                    <span className="text-xs mt-2 font-medium">Video</span>
                                                </div>
                                            ) : isDoc ? (
                                                <div className="w-full h-full flex flex-col items-center justify-center bg-white text-slate-600 p-4 text-center">
                                                    <FileText size={32} className="mb-2 text-blue-500" />
                                                    <span className="text-xs font-medium truncate w-full">{media.file_url.split('/').pop()}</span>
                                                    <span className="text-[10px] text-slate-400 mt-1 uppercase bg-slate-100 px-2 py-0.5 rounded">PDF</span>
                                                </div>
                                            ) : (
                                                <img src={`${API_BASE_URL}${media.file_url}`} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                                            )}

                                            {/* Hover Overlay */}
                                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition flex items-end justify-end p-2">
                                                <div className="bg-white/90 p-1.5 rounded-lg shadow-sm opacity-0 group-hover:opacity-100 transition translate-y-2 group-hover:translate-y-0">
                                                    <Eye size={16} className="text-slate-700" />
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Footer Actions */}
                        <div className="p-6 border-t border-slate-200 bg-white flex gap-4">
                            <button onClick={() => setSelectedClaim(null)} className="flex-1 py-3 border border-slate-300 rounded-xl font-medium text-slate-700 hover:bg-slate-50 transition">סגור</button>
                            <button onClick={() => alert('ממשק הפקת דוח שמאות יפתח כאן')} className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition">הפק דוח שמאות סופי</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Media Preview Modal */}
            {selectedMedia && (
                <div className="fixed inset-0 z-[60] bg-black/95 backdrop-blur-md flex items-center justify-center p-8 animate-in fade-in duration-200" onClick={() => setSelectedMedia(null)}>
                    <button className="absolute top-6 right-6 p-4 bg-white/10 hover:bg-white/20 rounded-full text-white transition z-50">
                        <X size={24} />
                    </button>

                    <div className="w-full h-full flex flex-col items-center justify-center pointer-events-none" onClick={e => e.stopPropagation()}>
                        <div className="relative pointer-events-auto max-w-5xl w-full max-h-[90vh] flex flex-col">
                            {selectedMedia.type === 'video' ? (
                                <video src={selectedMedia.url} controls autoPlay className="max-h-[85vh] rounded-lg shadow-2xl mx-auto" />
                            ) : selectedMedia.type === 'document' ? (
                                <div className="w-full h-[85vh] bg-white rounded-lg shadow-2xl flex flex-col overflow-hidden">
                                    <div className="bg-slate-100 p-4 flex justify-between items-center border-b">
                                        <h3 className="font-bold text-slate-700">תצוגת מסמך</h3>
                                        <a href={selectedMedia.url} download className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium">
                                            <Download size={16} /> הורד
                                        </a>
                                    </div>
                                    <iframe src={selectedMedia.url} className="flex-1 w-full h-full" title="Document Preview" />
                                </div>
                            ) : (
                                <img src={selectedMedia.url} className="max-h-[85vh] object-contain rounded-lg shadow-2xl mx-auto" />
                            )}

                            <p className="mt-4 text-center text-slate-400 font-mono text-sm pointer-events-auto bg-black/50 px-4 py-1 rounded-full mx-auto">{selectedMedia.url.split('/').pop()}</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Create Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="bg-blue-600 p-6 text-white text-center">
                            <h3 className="text-2xl font-bold">פתיחת דוח חדש</h3>
                            <p className="text-blue-100 mt-1">הזן פרטים ליצירת קישור למבוטח</p>
                        </div>

                        <div className="p-8">
                            {!createdLink ? (
                                <div className="space-y-4" style={{ direction: 'rtl' }}>
                                    <Input label="שם המבוטח" value={newClaimData.policy_holder_name} onChange={(e: any) => setNewClaimData({ ...newClaimData, policy_holder_name: e.target.value })} placeholder="ישראל ישראלי" />
                                    <Input label="כתובת מלאה" value={newClaimData.property_address} onChange={(e: any) => setNewClaimData({ ...newClaimData, property_address: e.target.value })} placeholder="רחוב, מספר, עיר" />
                                    <Input label="השתתפות עצמית (₪)" type="number" value={newClaimData.deductible_amount} onChange={(e: any) => setNewClaimData({ ...newClaimData, deductible_amount: Number(e.target.value) })} />

                                    <div className="pt-4 flex gap-3">
                                        <button onClick={() => setShowCreateModal(false)} className="flex-1 py-3 text-slate-600 font-bold hover:bg-slate-50 rounded-xl transition">ביטול</button>
                                        <button onClick={handleCreateClaim} className="flex-1 py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-200 transition">צור קישור</button>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center">
                                    <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <CheckCircle size={32} />
                                    </div>
                                    <h4 className="text-xl font-bold text-slate-900 mb-2">הקישור מוכן!</h4>
                                    <p className="text-slate-500 mb-6">שלח קישור זה למבוטח להתחלת תהליך התיעוד</p>

                                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 font-mono text-sm break-all text-slate-600 mb-6 select-all">
                                        {createdLink}
                                    </div>

                                    <div className="flex gap-3">
                                        <button onClick={() => { navigator.clipboard.writeText(createdLink); alert('הועתק!'); }} className="flex-1 py-3 bg-slate-900 text-white font-bold rounded-xl hover:bg-black transition">העתק קישור</button>
                                        <button onClick={() => { setShowCreateModal(false); setCreatedLink(null); setNewClaimData({ policy_holder_name: '', property_address: '', deductible_amount: 1500 }); }} className="flex-1 py-3 border border-slate-200 text-slate-700 font-bold rounded-xl hover:bg-slate-50 transition">סגור</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// UI Components
const KPICard = ({ title, value, icon, trend, positive, negative }: any) => (
    <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between h-full">
        <div>
            <div className="flex justify-between items-start mb-4">
                <div className="p-3 bg-slate-50 rounded-xl">{icon}</div>
                {trend && (
                    <span className={`text-xs font-bold px-2 py-1 rounded-full ${positive ? 'bg-green-100 text-green-700' : negative ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'}`}>
                        {trend}
                    </span>
                )}
            </div>
            <h3 className="text-slate-500 text-sm font-bold mb-1">{title}</h3>
            <p className="text-2xl font-bold text-slate-900">{value}</p>
        </div>
    </div>
);

const NavItem = ({ icon, label, active }: any) => (
    <button className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition font-medium ${active ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>
        {icon}
        <span>{label}</span>
    </button>
);

const FilterButton = ({ active, label, onClick }: any) => (
    <button onClick={onClick} className={`px-4 py-2 rounded-full text-sm font-medium transition ${active ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}>
        {label}
    </button>
);

const StatusBadge = ({ status }: { status: string }) => {
    const styles: any = {
        draft: 'bg-slate-100 text-slate-600',
        submitted: 'bg-blue-100 text-blue-700',
        approved: 'bg-green-100 text-green-700',
        rejected: 'bg-red-100 text-red-700',
        analyzing: 'bg-purple-100 text-purple-700 animate-pulse'
    };
    const labels: any = {
        draft: 'טיוטה',
        submitted: 'הוגש',
        approved: 'אושר',
        rejected: 'נדחה',
        analyzing: 'מנתח...',
        in_review: 'בבדיקה',
        closed: 'סגור'
    };
    return (
        <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${styles[status] || styles.draft}`}>
            {labels[status] || status}
        </span>
    );
};

const DetailCard = ({ label, value, highlight, danger }: any) => (
    <div className={`p-4 rounded-xl border ${highlight ? 'bg-blue-50 border-blue-100' : 'bg-white border-slate-100'}`}>
        <p className="text-xs font-bold text-slate-500 mb-1">{label}</p>
        <p className={`text-xl font-bold ${danger ? 'text-red-600' : 'text-slate-900'}`}>{value}</p>
    </div>
);

const SectionTitle = ({ title, count }: any) => (
    <div className="flex items-center gap-2 mb-4 mt-8 border-b border-slate-100 pb-2">
        <h4 className="font-bold text-slate-900">{title}</h4>
        {count !== undefined && <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full text-xs font-bold">{count}</span>}
    </div>
);

const Input = ({ label, ...props }: any) => (
    <div>
        <label className="block text-sm font-bold text-slate-700 mb-2">{label}</label>
        <input className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition" {...props} />
    </div>
);
