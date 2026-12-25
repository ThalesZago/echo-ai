// Uma linha de texto por projeto, pronta para o prompt do modelo.
export function formatRepo({ name, branch, dirty, commits }) {
  const [last, ...rest] = commits;
  const state = dirty ? `${dirty} arquivos alterados sem commit` : 'sem alterações pendentes';
  return (
    `- ${name} (branch ${branch}, ${state}): ` +
    (last ? `último commit ${last}` : 'sem commits') +
    (rest.length ? `; antes: ${rest.join('; ')}` : '')
  );
}
