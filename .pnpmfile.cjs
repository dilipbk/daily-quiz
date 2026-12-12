function readPackage(pkg) {
  if (pkg.name === 'drizzle-orm') {
    delete pkg.peerDependencies['@types/pg'];
    delete pkg.peerDependencies.kysely;
    delete pkg.peerDependenciesMeta['@types/pg'];
    delete pkg.peerDependenciesMeta.kysely;
  }
  // Pinned: unpinned, it would strip react from the mobile app's better-auth too (ADR 0090).
  if (pkg.name === 'better-auth' && pkg.version === '1.7.30') {
    delete pkg.peerDependencies.vitest;
    delete pkg.peerDependencies.react;
    delete pkg.peerDependencies['react-dom'];
    delete pkg.peerDependenciesMeta.vitest;
    delete pkg.peerDependenciesMeta.react;
    delete pkg.peerDependenciesMeta['react-dom'];
  }
  return pkg;
}

module.exports = { hooks: { readPackage } };
