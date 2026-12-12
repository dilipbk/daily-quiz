function readPackage(pkg) {
  if (pkg.name === 'drizzle-orm') {
    delete pkg.peerDependencies['@types/pg'];
    delete pkg.peerDependencies.kysely;
    delete pkg.peerDependenciesMeta['@types/pg'];
    delete pkg.peerDependenciesMeta.kysely;
  }
  return pkg;
}

module.exports = { hooks: { readPackage } };
