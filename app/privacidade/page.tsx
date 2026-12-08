import type { Metadata } from "next";
import Link from "next/link";
import { whatsappLink } from "@/shared/site";

export const metadata: Metadata = {
  title: "Política de Privacidade | Personalize",
  description: "Como a Personalize coleta, usa e protege os seus dados pessoais (LGPD).",
};

const UPDATED = "7 de dezembro de 2026";

export default function Privacidade() {
  return (
    <main className="legal-page">
      <article className="legal-card">
        <Link className="legal-back" href="/">
          ← Voltar ao site
        </Link>
        <h1>Política de Privacidade</h1>
        <p className="legal-updated">Atualizada em {UPDATED}</p>

        <p>
          A Personalize respeita a sua privacidade e trata os seus dados pessoais conforme a Lei Geral de Proteção de
          Dados (Lei nº 13.709/2018, a LGPD). Aqui explicamos, de forma direta, o que coletamos, por quê e quais são os
          seus direitos.
        </p>

        <h2>Quais dados coletamos</h2>
        <ul>
          <li>
            <strong>Dados que você informa ao comprar:</strong> nome, e-mail e WhatsApp.
          </li>
          <li>
            <strong>Dados do pedido:</strong> agendas escolhidas, valor, status do pagamento e data da compra.
          </li>
          <li>
            <strong>Dados técnicos:</strong> informações de acesso necessárias para o funcionamento e a segurança do site
            (por exemplo, limitar tentativas repetidas) e, quando ativados, dados de uso do site por ferramentas de
            análise.
          </li>
        </ul>
        <p>
          Não coletamos nem armazenamos os dados do seu cartão. O pagamento é feito no ambiente do Mercado Pago. Para pagar com Pix pedimos seu CPF: ele é enviado ao Mercado Pago apenas para gerar o Pix e não é gravado em nossa base.
        </p>

        <h2>Para que usamos os dados</h2>
        <ul>
          <li>Confirmar o seu e-mail com um código e identificar o seu pedido.</li>
          <li>Processar o pagamento, confirmar a compra e enviar o comprovante em PDF por e-mail.</li>
          <li>Entrar em contato sobre o seu pedido, inclusive pelo WhatsApp, quando necessário.</li>
          <li>Proteger o site contra fraudes e abusos e manter os registros de funcionamento.</li>
          <li>Entender como o site é usado, para melhorá-lo.</li>
        </ul>
        <p>
          As bases legais são a execução do contrato de compra, o cumprimento de obrigações legais e o nosso legítimo
          interesse em manter o site seguro e funcionando.
        </p>

        <h2>Com quem compartilhamos</h2>
        <p>Compartilhamos apenas o necessário, com empresas que prestam serviços para o funcionamento da loja:</p>
        <ul>
          <li>
            <strong>Mercado Pago:</strong> processamento do pagamento.
          </li>
          <li>
            <strong>Hospedagem e banco de dados:</strong> serviços em nuvem onde o site e os dados ficam armazenados.
          </li>
          <li>
            <strong>Envio de e-mail:</strong> serviço usado para enviar o código de confirmação e o comprovante.
          </li>
          <li>
            <strong>Google Analytics e Microsoft Clarity:</strong> estatísticas de uso do site, quando ativados.
          </li>
          <li>
            <strong>Ferramentas de operação:</strong> notificações internas e armazenamento de registros do sistema.
          </li>
        </ul>
        <p>Não vendemos os seus dados e não os usamos para propaganda de terceiros.</p>

        <h2>Cookies</h2>
        <p>
          Usamos um cookie essencial, assinado, para manter a sua verificação de e-mail durante a compra. As ferramentas
          de análise, quando ativadas, podem usar cookies próprios para medir o uso do site.
        </p>

        <h2>Por quanto tempo guardamos</h2>
        <p>
          Guardamos os dados pelo tempo necessário para cumprir as finalidades acima e as obrigações legais, como as
          fiscais e de garantia. Depois disso, eles são apagados ou anonimizados.
        </p>

        <h2>Os seus direitos</h2>
        <p>A LGPD garante que você pode, a qualquer momento:</p>
        <ul>
          <li>confirmar se tratamos os seus dados e acessá-los;</li>
          <li>corrigir dados incompletos ou desatualizados;</li>
          <li>pedir a exclusão, a anonimização ou o bloqueio de dados desnecessários;</li>
          <li>pedir a portabilidade dos dados e informações sobre o compartilhamento;</li>
          <li>retirar o consentimento, quando ele for a base do tratamento.</li>
        </ul>

        <h2>Como falar com a gente</h2>
        <p>
          Para exercer qualquer direito ou tirar dúvidas sobre esta política,{" "}
          <a href={whatsappLink("Olá! Tenho uma dúvida sobre privacidade e dados pessoais.")} target="_blank" rel="noreferrer">
            fale conosco pelo WhatsApp
          </a>
          .
        </p>
        <p>
          Se mudarmos esta política, publicaremos a nova versão nesta página, com a data de atualização no topo.
        </p>
      </article>
    </main>
  );
}
