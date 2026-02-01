import { Link } from 'react-router-dom';
import { Sparkles, Camera, Users, PieChart } from 'lucide-react';

export function Landing() {
    return (
        <div className="min-h-screen flex flex-col">
            {/* Hero section */}
            <header className="px-6 py-4 flex items-center justify-between">
                <h1 className="font-display font-bold text-lg">✦ SnapSplit</h1>
                <Link to="/login" className="btn-primary btn-sm">
                    Log in →
                </Link>
            </header>

            <main className="flex-1 flex flex-col justify-center px-6 py-12">
                <div className="max-w-lg mx-auto">
                    {/* Headline */}
                    <div className="flex items-center gap-2 mb-4">
                        <Sparkles className="w-5 h-5 text-primary-500" />
                    </div>
                    <h2 className="font-display text-4xl md:text-5xl font-bold leading-tight mb-6 text-balance">
                        Split bills in seconds, not spreadsheets
                    </h2>
                    <p className="text-lg text-neutral-600 mb-8 leading-relaxed">
                        Upload a bill. We understand it. Track it as your expense or split it with your group. Simple.
                    </p>

                    {/* CTA */}
                    <div className="flex flex-col sm:flex-row gap-4 mb-12">
                        <Link to="/register" className="btn-primary btn-lg w-full sm:w-auto">
                            Get Started Free
                        </Link>
                        <Link to="/login" className="btn-secondary btn-lg w-full sm:w-auto">
                            Watch Demo
                        </Link>
                    </div>

                    {/* Value props */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-12">
                        <div className="flex items-start gap-3">
                            <div className="p-2 bg-primary-100 rounded-xl">
                                <Camera className="w-5 h-5 text-primary-500" />
                            </div>
                            <div>
                                <h3 className="font-semibold text-sm">Snap & Extract</h3>
                                <p className="text-xs text-neutral-500">OCR reads your receipt automatically</p>
                            </div>
                        </div>
                        <div className="flex items-start gap-3">
                            <div className="p-2 bg-secondary-100 rounded-xl">
                                <Users className="w-5 h-5 text-secondary-500" />
                            </div>
                            <div>
                                <h3 className="font-semibold text-sm">Easy Splitting</h3>
                                <p className="text-xs text-neutral-500">Equal or custom, you choose</p>
                            </div>
                        </div>
                        <div className="flex items-start gap-3">
                            <div className="p-2 bg-neutral-100 rounded-xl">
                                <PieChart className="w-5 h-5 text-neutral-600" />
                            </div>
                            <div>
                                <h3 className="font-semibold text-sm">Clear Balances</h3>
                                <p className="text-xs text-neutral-500">Know who owes what</p>
                            </div>
                        </div>
                    </div>

                    {/* Trust badges */}
                    <div className="flex items-center gap-6 text-sm text-neutral-500">
                        <span className="flex items-center gap-2">
                            <span className="text-primary-500">✦</span>
                            No bank connect needed
                        </span>
                        <span className="flex items-center gap-2">
                            <span className="text-primary-500">✦</span>
                            Free for 10 uploads/month
                        </span>
                    </div>
                </div>
            </main>

            {/* Footer stats */}
            <footer className="border-t border-neutral-200 px-6 py-4 bg-white">
                <div className="max-w-lg mx-auto flex items-center justify-between text-sm">
                    <div className="flex items-center gap-4">
                        <div>
                            <span className="font-bold text-neutral-900">10k+</span>
                            <span className="text-neutral-500 ml-1">users</span>
                        </div>
                        <div className="w-px h-4 bg-neutral-200"></div>
                        <div>
                            <span className="font-bold text-neutral-900">$2M+</span>
                            <span className="text-neutral-500 ml-1">split</span>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
}
