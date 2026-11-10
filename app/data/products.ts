export type Product = {
  slug: string;
  name: string;
  image: string;
  /** preço em centavos (8990 = R$ 89,90). No futuro o backend é quem decide o valor (RN08). */
  priceCents: number;
  description: string;
  benefits: string[];
};

// TODO: troque preços, descrições e benefícios pelos reais.
export const products: Product[] = [
  {
    slug: "agenda-gryffindor",
    name: "Agenda Gryffindor",
    image: "/agendas/agenda-gryffindor.webp",
    priceCents: 8990,
    description: "Para quem vive a magia todos os dias.",
    benefits: [
      "Capa com a arte do seu universo",
      "Encadernação em espiral",
      "Feita sob encomenda",
    ],
  },
  {
    slug: "caderno-terapeutico-manuela",
    name: "Caderno Terapêutico Manuela",
    image: "/agendas/agenda-manuela.webp",
    priceCents: 8990,
    description: "Um espaço calmo para organizar a rotina e os sentimentos.",
    benefits: [
      "Capa personalizada com seu nome",
      "Encadernação em espiral",
      "Feito sob encomenda",
    ],
  },
  {
    slug: "agenda-the-vampire-diaries",
    name: "Agenda The Vampire Diaries",
    image: "/agendas/agenda-vampire.webp",
    priceCents: 8990,
    description: "Sombria, elegante e com a sua cara.",
    benefits: [
      "Capa com a arte do seu universo",
      "Encadernação em espiral",
      "Feita sob encomenda",
    ],
  },
];

export const getProduct = (slug: string): Product | undefined => products.find((p) => p.slug === slug);
