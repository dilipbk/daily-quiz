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
  // Shiki's tokenizer lists the types of the HTML tree it never builds here (ADR 0109).
  if (['@shikijs/primitive', '@shikijs/types'].includes(pkg.name) && pkg.version === '4.6.1') {
    delete pkg.dependencies['@types/hast'];
  }
  return pkg;
}

module.exports = { hooks: { readPackage } };
