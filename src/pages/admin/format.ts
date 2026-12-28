export const money = (amount: number) => '$' + amount.toLocaleString('es-CL');

export const date = (value: string) => new Date(value).toLocaleDateString('es-CL', {
    dateStyle: 'medium',
    timeZone: 'America/Santiago',
  });

export const code = (id: number) => 'PRO-' + String(id).padStart(3, '0');
