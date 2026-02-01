import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Camera, Upload as UploadIcon, Pencil, ArrowLeft, Check, Loader2 } from 'lucide-react';
import { api, ApiError, type GroupSummary } from '../../lib/api.ts';

type UploadMode = 'select' | 'capture' | 'manual' | 'processing' | 'review';

export function Upload() {
    const navigate = useNavigate();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const cameraInputRef = useRef<HTMLInputElement>(null);

    const [mode, setMode] = useState<UploadMode>('select');
    const [billId, setBillId] = useState<string | null>(null);
    const [processingProgress, setProcessingProgress] = useState(0);

    // Manual entry state
    const [manualData, setManualData] = useState({
        amount: '',
        merchant: '',
        expenseDate: new Date().toISOString().split('T')[0],
        notes: '',
        isShared: false,
        groupId: '',
    });

    // Extraction review state
    const [extraction, setExtraction] = useState({
        total: '',
        merchant: '',
        date: '',
        isShared: false,
        groupId: '',
    });

    const { data: groupsData } = useQuery({
        queryKey: ['groups'],
        queryFn: () => api.getGroups(),
    });

    const uploadMutation = useMutation({
        mutationFn: async (file: File) => {
            const idempotencyKey = crypto.randomUUID();
            const result = await api.uploadBill(file, idempotencyKey);
            return result;
        },
        onSuccess: (data) => {
            setBillId(data.id);
            setMode('processing');
            pollForCompletion(data.id);
        },
        onError: (error) => {
            if (error instanceof ApiError && error.code === 'UPLOAD_LIMIT_REACHED') {
                alert('You\'ve reached your monthly upload limit. Please upgrade to Pro!');
            }
        },
    });

    const manualMutation = useMutation({
        mutationFn: () => api.createManualExpense({
            amount: parseFloat(manualData.amount),
            merchant: manualData.merchant,
            expenseDate: manualData.expenseDate,
            notes: manualData.notes || undefined,
            isShared: manualData.isShared,
            groupId: manualData.isShared ? manualData.groupId : undefined,
        }),
        onSuccess: (expense) => {
            if (manualData.isShared && expense.id) {
                navigate(`/split/${expense.id}`);
            } else {
                navigate('/timeline');
            }
        },
    });

    const confirmMutation = useMutation({
        mutationFn: async () => {
            if (!billId) throw new Error('No bill ID');

            // First correct the extraction if needed
            await api.correctExtraction(billId, {
                extractedTotal: extraction.total,
                extractedMerchant: extraction.merchant,
                extractedDate: extraction.date,
            });

            // Get the extraction ID from the bill
            const bill = await api.getBill(billId);
            if (!bill.extraction?.id) throw new Error('No extraction found');

            // Create expense from extraction
            return api.createFromExtraction(
                bill.extraction.id,
                extraction.isShared,
                extraction.isShared ? extraction.groupId : undefined
            );
        },
        onSuccess: (expense) => {
            if (extraction.isShared && expense.id) {
                navigate(`/split/${expense.id}`);
            } else {
                navigate('/timeline');
            }
        },
    });

    const pollForCompletion = (uploadedBillId: string) => {
        if (!uploadedBillId) return;

        const interval = setInterval(async () => {
            setProcessingProgress((p) => Math.min(p + 15, 90));

            try {
                const status = await api.getBillStatus(uploadedBillId);

                if (status.status === 'completed') {
                    clearInterval(interval);
                    setProcessingProgress(100);

                    // Get extraction data
                    const bill = await api.getBill(uploadedBillId);
                    if (bill.extraction) {
                        setExtraction({
                            total: bill.extraction.extractedTotal || '',
                            merchant: bill.extraction.extractedMerchant || '',
                            date: bill.extraction.extractedDate || '',
                            isShared: false,
                            groupId: '',
                        });
                    }

                    setTimeout(() => setMode('review'), 500);
                } else if (status.status === 'failed') {
                    clearInterval(interval);
                    alert('Failed to process bill. Please try again.');
                    setMode('select');
                }
            } catch (error) {
                console.error('Polling error:', error);
            }
        }, 1500);
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            uploadMutation.mutate(file);
        }
    };

    const handleCameraCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            uploadMutation.mutate(file);
        }
    };

    // Select mode
    if (mode === 'select') {
        return (
            <div className="animate-fade-in">
                <button
                    onClick={() => navigate(-1)}
                    className="flex items-center gap-2 text-neutral-500 mb-6 hover:text-neutral-700"
                >
                    <ArrowLeft className="w-5 h-5" />
                    Back
                </button>

                <h1 className="font-display text-2xl font-bold mb-8">Add an Expense</h1>

                <div className="space-y-4">
                    {/* Camera capture */}
                    <button
                        onClick={() => cameraInputRef.current?.click()}
                        className="w-full card flex items-center gap-4 p-6 hover:shadow-soft transition-all group"
                    >
                        <div className="p-3 bg-primary-100 rounded-xl group-hover:bg-primary-200 transition-colors">
                            <Camera className="w-6 h-6 text-primary-500" />
                        </div>
                        <div className="text-left">
                            <h3 className="font-semibold">Take Photo</h3>
                            <p className="text-sm text-neutral-500">Capture a receipt with your camera</p>
                        </div>
                    </button>
                    <input
                        ref={cameraInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleCameraCapture}
                        className="hidden"
                    />

                    {/* File upload */}
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full card flex items-center gap-4 p-6 hover:shadow-soft transition-all group"
                    >
                        <div className="p-3 bg-secondary-100 rounded-xl group-hover:bg-secondary-200 transition-colors">
                            <UploadIcon className="w-6 h-6 text-secondary-500" />
                        </div>
                        <div className="text-left">
                            <h3 className="font-semibold">Upload File</h3>
                            <p className="text-sm text-neutral-500">Photo or PDF from your device</p>
                        </div>
                    </button>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,application/pdf"
                        onChange={handleFileSelect}
                        className="hidden"
                    />

                    {/* Manual entry */}
                    <button
                        onClick={() => setMode('manual')}
                        className="w-full card flex items-center gap-4 p-6 hover:shadow-soft transition-all group"
                    >
                        <div className="p-3 bg-neutral-100 rounded-xl group-hover:bg-neutral-200 transition-colors">
                            <Pencil className="w-6 h-6 text-neutral-600" />
                        </div>
                        <div className="text-left">
                            <h3 className="font-semibold">Enter Manually</h3>
                            <p className="text-sm text-neutral-500">Type in the details yourself</p>
                        </div>
                    </button>
                </div>
            </div>
        );
    }

    // Processing mode
    if (mode === 'processing') {
        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center animate-fade-in">
                <div className="flex gap-2 mb-6">
                    <div className="processing-dot"></div>
                    <div className="processing-dot" style={{ animationDelay: '0.2s' }}></div>
                    <div className="processing-dot" style={{ animationDelay: '0.4s' }}></div>
                </div>

                <h2 className="font-display text-xl font-semibold mb-4">Processing your bill...</h2>

                <div className="w-64 progress-bar mb-4">
                    <div
                        className="progress-fill"
                        style={{ width: `${processingProgress}%` }}
                    ></div>
                </div>

                <p className="text-neutral-500 text-sm">
                    {processingProgress < 50 ? 'Reading text...' : 'Extracting details...'}
                </p>
            </div>
        );
    }

    // Manual entry mode
    if (mode === 'manual') {
        return (
            <div className="animate-fade-in">
                <div className="flex items-center justify-between mb-6">
                    <button
                        onClick={() => setMode('select')}
                        className="text-neutral-500 hover:text-neutral-700"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={() => manualMutation.mutate()}
                        disabled={!manualData.amount || !manualData.merchant || manualMutation.isPending}
                        className="btn-primary btn-sm"
                    >
                        {manualMutation.isPending ? 'Saving...' : 'Save'}
                    </button>
                </div>

                <h1 className="font-display text-2xl font-bold mb-6">New Expense</h1>

                <form className="space-y-5">
                    <div>
                        <label className="label">Amount *</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400">$</span>
                            <input
                                type="number"
                                step="0.01"
                                value={manualData.amount}
                                onChange={(e) => setManualData({ ...manualData, amount: e.target.value })}
                                className="input pl-8 text-2xl font-semibold"
                                placeholder="0.00"
                                required
                            />
                        </div>
                    </div>

                    <div>
                        <label className="label">Merchant *</label>
                        <input
                            type="text"
                            value={manualData.merchant}
                            onChange={(e) => setManualData({ ...manualData, merchant: e.target.value })}
                            className="input"
                            placeholder="Where did you spend?"
                            required
                        />
                    </div>

                    <div>
                        <label className="label">Date *</label>
                        <input
                            type="date"
                            value={manualData.expenseDate}
                            onChange={(e) => setManualData({ ...manualData, expenseDate: e.target.value })}
                            className="input"
                            required
                        />
                    </div>

                    <div>
                        <label className="label">Notes (optional)</label>
                        <textarea
                            value={manualData.notes}
                            onChange={(e) => setManualData({ ...manualData, notes: e.target.value })}
                            className="input min-h-[80px]"
                            placeholder="Add any notes..."
                        />
                    </div>

                    <div>
                        <label className="label mb-3">This expense is:</label>
                        <div className="toggle-group w-full">
                            <button
                                type="button"
                                onClick={() => setManualData({ ...manualData, isShared: false, groupId: '' })}
                                className={`flex-1 ${!manualData.isShared ? 'toggle-item-active' : 'toggle-item'}`}
                            >
                                ● Mine
                            </button>
                            <button
                                type="button"
                                onClick={() => setManualData({ ...manualData, isShared: true })}
                                className={`flex-1 ${manualData.isShared ? 'toggle-item-active' : 'toggle-item'}`}
                            >
                                ○ Shared
                            </button>
                        </div>
                    </div>

                    {manualData.isShared && groupsData?.groups && (
                        <div>
                            <label className="label">Select Group</label>
                            <select
                                value={manualData.groupId}
                                onChange={(e) => setManualData({ ...manualData, groupId: e.target.value })}
                                className="input"
                            >
                                <option value="">Choose a group...</option>
                                {groupsData.groups.map((group: GroupSummary) => (
                                    <option key={group.id} value={group.id}>{group.name}</option>
                                ))}
                            </select>
                        </div>
                    )}
                </form>
            </div>
        );
    }

    // Review mode
    if (mode === 'review') {
        return (
            <div className="animate-fade-in">
                <div className="flex items-center justify-between mb-6">
                    <button
                        onClick={() => setMode('select')}
                        className="text-neutral-500 hover:text-neutral-700"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={() => confirmMutation.mutate()}
                        disabled={!extraction.total || !extraction.merchant || confirmMutation.isPending}
                        className="btn-primary btn-sm"
                    >
                        {confirmMutation.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <>
                                <Check className="w-4 h-4 mr-1" />
                                Done
                            </>
                        )}
                    </button>
                </div>

                <div className="flex items-center gap-2 text-secondary-600 mb-4">
                    <Check className="w-5 h-5" />
                    <span className="font-semibold">Bill Processed</span>
                </div>

                <h1 className="font-display text-2xl font-bold mb-6">Review Extraction</h1>

                <form className="space-y-5">
                    <div>
                        <label className="label">Total Amount</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400">$</span>
                            <input
                                type="number"
                                step="0.01"
                                value={extraction.total}
                                onChange={(e) => setExtraction({ ...extraction, total: e.target.value })}
                                className="input pl-8 text-2xl font-semibold"
                                placeholder="0.00"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="label">Merchant</label>
                        <input
                            type="text"
                            value={extraction.merchant}
                            onChange={(e) => setExtraction({ ...extraction, merchant: e.target.value })}
                            className="input"
                        />
                    </div>

                    <div>
                        <label className="label">Date</label>
                        <input
                            type="date"
                            value={extraction.date}
                            onChange={(e) => setExtraction({ ...extraction, date: e.target.value })}
                            className="input"
                        />
                    </div>

                    <div>
                        <label className="label mb-3">This expense is:</label>
                        <div className="toggle-group w-full">
                            <button
                                type="button"
                                onClick={() => setExtraction({ ...extraction, isShared: false, groupId: '' })}
                                className={`flex-1 ${!extraction.isShared ? 'toggle-item-active' : 'toggle-item'}`}
                            >
                                ● Mine
                            </button>
                            <button
                                type="button"
                                onClick={() => setExtraction({ ...extraction, isShared: true })}
                                className={`flex-1 ${extraction.isShared ? 'toggle-item-active' : 'toggle-item'}`}
                            >
                                ○ Shared
                            </button>
                        </div>
                    </div>

                    {extraction.isShared && groupsData?.groups && (
                        <div>
                            <label className="label">Select Group</label>
                            <select
                                value={extraction.groupId}
                                onChange={(e) => setExtraction({ ...extraction, groupId: e.target.value })}
                                className="input"
                            >
                                <option value="">Choose a group...</option>
                                {groupsData.groups.map((group: GroupSummary) => (
                                    <option key={group.id} value={group.id}>{group.name}</option>
                                ))}
                            </select>
                        </div>
                    )}
                </form>
            </div>
        );
    }

    return null;
}
