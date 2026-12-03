// Dados iniciais da Costelaria do Gordão.
// REGRA: aqui só entram informações confirmadas pelo estabelecimento.
// Tudo o que ainda não foi confirmado fica vazio (null / "" / []) e a página
// mostra "a informar" em vez de inventar.

export const SCHEMA_VERSION = 1;

export const WEEKDAYS = [
  'Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira',
  'Quinta-feira', 'Sexta-feira', 'Sábado',
];

export const GALLERY_SLOTS = [
  { slot: 'picanha', label: 'Picanha na chapa' },
  { slot: 'churrasco', label: 'Churrasco' },
  { slot: 'grelhados', label: 'Carnes grelhadas' },
  { slot: 'acompanhamentos', label: 'Acompanhamentos' },
  { slot: 'ambiente', label: 'Ambiente interno' },
  { slot: 'fachada', label: 'Fachada do restaurante' },
];

export const MENU_CATEGORIES = [
  { id: 'pratos-principais', name: 'Pratos principais' },
  { id: 'carnes', name: 'Carnes' },
  { id: 'porcoes', name: 'Porções' },
  { id: 'bebidas', name: 'Bebidas' },
];

export const REVIEW_STATUS = ['pendente', 'aprovada', 'oculta'];
export const IMAGE_KINDS = ['oficial', 'ilustrativa'];

export function createDefaultState() {
  return {
    version: SCHEMA_VERSION,
    updatedAt: null,
    info: {
      name: 'Costelaria do Gordão',
      category: 'Costelaria · Churrascaria',
      tagline: 'Costela de chão, assada devagar no fogo. E o chopp vem em dobro.',
      address: {
        street: '',
        district: '',
        city: 'Itapecerica da Serra',
        state: 'SP',
        cep: '',
      },
      priceRange: { min: null, max: null },
      rating: { average: null, count: 0, source: '' },
      instagram: { handle: '', url: '' },
      phone: '',
      whatsapp: '',
      hoursNote: '',
      heroImageId: null,
    },
    // Horário por dia: ainda não confirmado. Preencher no painel.
    hours: WEEKDAYS.map((_, day) => ({ day, open: '', close: '', closed: false })),
    gallery: GALLERY_SLOTS.map(({ slot, label }) => ({
      id: `img-${slot}`,
      slot,
      label,
      src: null,
      alt: label,
      kind: 'oficial',
      credit: '',
    })),
    menu: MENU_CATEGORIES.map((c) => ({ ...c, items: [] })),
    reviews: [],
  };
}
