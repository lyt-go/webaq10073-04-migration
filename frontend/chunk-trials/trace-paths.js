export function canonicalPaths(edges, source, target) {
  const follow = path => {
    const last = path.at(-1);
    if (last === target) return [path];
    return edges
      .filter(([from, to]) => from === last && !path.includes(to))
      .flatMap(([, to]) => follow([...path, to]));
  };
  return follow([source]);
}
