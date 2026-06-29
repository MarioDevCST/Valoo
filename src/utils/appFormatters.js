export function getInitials(name) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((chunk) => chunk[0]?.toUpperCase() || '')
    .join('')
}

export function getSourceText(source) {
  if (source === 'firebase') {
    return 'Firebase conectado'
  }

  if (source === 'firebase-empty') {
    return 'Firebase listo sin datos'
  }

  return 'Modo demo'
}

export function formatSyncLabel(value) {
  if (!value) {
    return 'pendiente'
  }

  return new Date(value).toLocaleString('es-ES', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
  })
}
