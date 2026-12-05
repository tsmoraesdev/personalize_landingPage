// Base de conhecimento do atendente. É o ÚNICO conteúdo que a IA pode usar para responder
// (além do catálogo em shared/catalog.ts). Edite com as informações reais da loja.
// TODO: confirme prazos, formas de pagamento e regras antes de publicar.

export type FaqItem = { q: string; a: string };

export const storeFaq: FaqItem[] = [
  {
    q: "Como funciona a compra?",
    a: "Você escolhe uma ou mais agendas, adiciona ao carrinho, informa nome, e-mail e WhatsApp, confirma o e-mail com um código de 6 dígitos e paga pelo Mercado Pago. Depois do pagamento aprovado você recebe um e-mail de confirmação com o comprovante em PDF.",
  },
  {
    q: "Posso comprar mais de uma agenda?",
    a: "Sim. O carrinho aceita várias agendas, com quantidade de 1 a 10 por modelo.",
  },
  {
    q: "Como peço uma personalização específica?",
    a: "Para uma personalização diferente das opções do site, fale com a equipe pelo WhatsApp (botão 'Quero uma personalização específica'). Depois de comprar, você também pode enviar os detalhes pela página do pedido.",
  },
  {
    q: "Quais as formas de pagamento?",
    a: "O pagamento é feito pelo Mercado Pago, que oferece as formas disponíveis na sua conta ou cartão (por exemplo Pix e cartão). As opções exatas aparecem na tela do Mercado Pago.",
  },
  {
    q: "Por que preciso confirmar o e-mail?",
    a: "Por segurança. Enviamos um código de 6 dígitos que vale por 5 minutos; só depois de confirmar o e-mail o pagamento é liberado.",
  },
  {
    q: "Não recebi o código por e-mail.",
    a: "Confira a caixa de spam e aguarde cerca de 30 segundos para pedir um novo código. Cada novo código invalida o anterior.",
  },
  {
    q: "Prazo de produção e entrega?",
    a: "As agendas são feitas sob encomenda. O prazo exato e o frete são combinados com a equipe pelo WhatsApp (informação a confirmar pela loja).",
  },
];
