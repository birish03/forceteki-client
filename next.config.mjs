/** @type {import('next').NextConfig} */
const nextConfig = {
    // the Docker image for a self-hosted server (Dockerfile) runs Next's standalone server; other builds are unchanged
    ...(process.env.NEXT_OUTPUT === 'standalone' ? { output: 'standalone' } : {}),
    images: {
        domains: ['karabast-data.s3.amazonaws.com'],
        // a self-hosted server serves images straight from where they are, rather than resizing them on its small machine
        ...(process.env.NEXT_PUBLIC_SELF_HOSTED === 'true' ? { unoptimized: true } : {}),
    },
    typescript: {
        // the self-hosted Docker image is built on a small server; the code is type-checked by `npm run lint` in CI
        ignoreBuildErrors: process.env.NEXT_SKIP_TYPECHECK === 'true',
    },
    eslint: {
        // TODO: re-enable linting if we can get vscode to do auto-fixes like with the BE repo setup
        ignoreDuringBuilds: true,
        // `next lint` only covers src/ by default
        dirs: ['src', 'test'],
    },
    webpack(config) {
        // Add SVGR loader for importing SVGs as React components
        config.module.rules.push({
            test: /\.svg$/,
            use: [
                {
                    loader: '@svgr/webpack',
                    options: {
                        svgoConfig: {
                            plugins: [
                                {
                                    name: 'removeStyleElement',
                                },
                                {
                                    name: 'removeAttrs',
                                    params: {
                                        attrs: 'class',
                                    },
                                },
                                {
                                    name: 'addAttributesToSVGElement',
                                    params: {
                                        attributes: [{ fill: 'currentColor' }],
                                    },
                                },
                            ],
                        },
                    },
                },
            ],
        });
        return config;
    },
};

export default nextConfig;
