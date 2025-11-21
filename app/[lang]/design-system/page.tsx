import React from 'react';

export default function DesignSystemPage() {
    return (
        <div className="min-h-screen bg-white">
            {/* Minimal Header */}
            <header className="border-b border-gray-100 py-8">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <h1 className="text-display text-dark-brown">Design System</h1>
                    <p className="text-subheading text-gray-500 mt-2">NatGeo Cuatrociénegas</p>
                </div>
            </header>

            <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 space-y-24">
                {/* Color Palette */}
                <section>
                    <div className="mb-12">
                        <h2 className="text-heading text-dark-brown mb-4">Color Palette</h2>
                        <p className="text-body text-gray-600 max-w-2xl">
                            Our color system is inspired by the natural beauty of Cuatrociénegas,
                            featuring earthy tones and vibrant accents that reflect the region&apos;s unique ecosystem.
                        </p>
                    </div>

                    {/* Color Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-8">
                        <div className="group">
                            <div className="aspect-square bg-turquoise rounded-2xl mb-4 group-hover:scale-105 transition-transform duration-300" />
                            <div>
                                <h3 className="text-subheading text-dark-brown mb-1">Turquoise</h3>
                                <p className="text-caption text-gray-500">#3ED3D1</p>
                            </div>
                        </div>

                        <div className="group">
                            <div className="aspect-square bg-beige rounded-2xl mb-4 group-hover:scale-105 transition-transform duration-300" />
                            <div>
                                <h3 className="text-subheading text-dark-brown mb-1">Beige</h3>
                                <p className="text-caption text-gray-500">#D0C8B4</p>
                            </div>
                        </div>

                        <div className="group">
                            <div className="aspect-square bg-light-blue rounded-2xl mb-4 group-hover:scale-105 transition-transform duration-300" />
                            <div>
                                <h3 className="text-subheading text-dark-brown mb-1">Light Blue</h3>
                                <p className="text-caption text-gray-500">#CADFE2</p>
                            </div>
                        </div>

                        <div className="group">
                            <div className="aspect-square bg-dark-brown rounded-2xl mb-4 group-hover:scale-105 transition-transform duration-300" />
                            <div>
                                <h3 className="text-subheading text-dark-brown">Umber</h3>
                                <p className="text-caption text-gray-500">#3E3320</p>
                            </div>
                        </div>

                        <div className="group">
                            <div className="aspect-square bg-white border-2 border-gray-200 rounded-2xl mb-4 group-hover:scale-105 transition-transform duration-300" />
                            <div>
                                <h3 className="text-subheading text-dark-brown mb-1">White</h3>
                                <p className="text-caption text-gray-500">#FFFFFF</p>
                            </div>
                        </div>

                        <div className="group">
                            <div className="aspect-square bg-olive rounded-2xl mb-4 group-hover:scale-105 transition-transform duration-300" />
                            <div>
                                <h3 className="text-subheading text-dark-brown">Olive Green</h3>
                                <p className="text-caption text-gray-500">#596A42</p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Typography */}
                <section>
                    <div className="mb-12">
                        <h2 className="text-heading text-dark-brown mb-4">Typography</h2>
                        <p className="text-body text-gray-600 max-w-2xl">Our typography system balances readability with personality. Font family: <span className="font-semibold text-dark-brown">TBD</span>.</p>
                    </div>

                    {/* Type Scale */}
                    <div className="space-y-12">
                        {/* Display Text */}
                        <div className="border-b border-gray-100 pb-8">
                            <div className="mb-4">
                                <h1 className="text-display text-dark-brown">Display Text</h1>
                            </div>
                            <div className="flex flex-wrap gap-8 text-sm text-gray-500">
                                <span>serif • 6rem • bold • leading-tight</span>
                                <span>Family: TBD</span>
                            </div>
                        </div>

                        {/* Heading Text */}
                        <div className="border-b border-gray-100 pb-8">
                            <div className="mb-4">
                                <h2 className="text-heading text-dark-brown">Heading Text</h2>
                            </div>
                            <div className="flex flex-wrap gap-8 text-sm text-gray-500">
                                <span>sans • 2xl→4xl • semibold • leading-tight</span>
                                <span>Family: TBD</span>
                            </div>
                        </div>

                        {/* Subheading Text */}
                        <div className="border-b border-gray-100 pb-8">
                            <div className="mb-4">
                                <h3 className="text-subheading text-dark-brown">Subheading Text</h3>
                            </div>
                            <div className="flex flex-wrap gap-8 text-sm text-gray-500">
                                <span>sans • xl→2xl • medium • leading-snug</span>
                                <span>Family: TBD</span>
                            </div>
                        </div>

                        {/* Body Text */}
                        <div className="border-b border-gray-100 pb-8">
                            <div className="mb-4">
                                <p className="text-body text-dark-brown">Body text is designed for optimal readability with relaxed line height and comfortable spacing.</p>
                            </div>
                            <div className="flex flex-wrap gap-8 text-sm text-gray-500">
                                <span>sans • base • leading-relaxed</span>
                                <span>Family: TBD</span>
                            </div>
                        </div>

                        {/* Caption Text */}
                        <div className="pb-8">
                            <div className="mb-4">
                                <p className="text-caption text-gray-600">Caption text is used for metadata, labels, and supplementary information.</p>
                            </div>
                            <div className="flex flex-wrap gap-8 text-sm text-gray-500">
                                <span>sans • sm • gray-600</span>
                                <span>Family: TBD</span>
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            {/* Minimal Footer */}
            <footer className="border-t border-gray-100 py-12 mt-24">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="text-center">
                        <p className="text-caption text-gray-500">Design System v1.0 • NatGeo Cuatrociénegas</p>
                    </div>
                </div>
            </footer>
        </div>
    );
} 