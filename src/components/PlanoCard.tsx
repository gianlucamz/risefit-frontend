import { LinkAssinarPlano } from "./SomenteVisitante";
import type { PlanoDetalhes } from "@/services/api";

export interface PlanoCardProps {
  plano: PlanoDetalhes;
  destaque?: boolean;
}

function formatarPrecoSemCifrao(valor: string | number): string {
  const numero =
    typeof valor === "number" ? valor : Number(String(valor).replace(",", "."));
  if (!Number.isFinite(numero)) return String(valor);
  return numero.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function extrairBeneficios(descricao?: string | null): string[] {
  if (!descricao || !descricao.trim()) {
    return [
      "Acesso completo à plataforma RiseFit",
      "Acompanhamento de evolução",
      "Suporte da equipe especializada",
    ];
  }

  const partes = descricao
    .split(/\r?\n|;|•/)
    .map((item) => item.trim())
    .filter(Boolean);

  if (partes.length > 1) return partes;

  return [
    descricao.trim(),
    "Acompanhamento contínuo na RiseFit",
    "Suporte especializado",
  ];
}

function IconeCheck() {
  return (
    <svg
      width="13"
      height="10"
      viewBox="0 0 13 10"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mt-1.25 shrink-0 text-brand"
      aria-hidden="true"
    >
      <path d="M1 5.2 4.6 8.8 12 1.2" />
    </svg>
  );
}

export default function PlanoCard({ plano, destaque = false }: PlanoCardProps) {
  const precoFormatado = formatarPrecoSemCifrao(plano.preco);
  const beneficios = extrairBeneficios(plano.descricao);
  const resumoCurto =
    plano.descricao?.trim() ||
    `Plano ${plano.nome} com duração de ${plano.duracaoMeses} ${
      plano.duracaoMeses === 1 ? "mês" : "meses"
    }.`;

  return (
    <article
      className={`relative flex w-full max-w-94.25 flex-col bg-white px-6 pb-6 pt-9 lg:h-116.25 lg:px-8 lg:pb-6 lg:pt-9 ${
        destaque
          ? "rounded-[27px] border-[2.5px] border-brand"
          : "rounded-[26px] border border-black"
      }`}
    >
      {destaque && (
        <span className="absolute -top-4.5 left-1/2 z-10 flex h-8.5 -translate-x-1/2 items-center justify-center whitespace-nowrap rounded-full bg-brand px-5 text-sm font-medium text-white shadow-sm">
          Mais escolhido
        </span>
      )}

      <div>
        <h3 className="text-[32px] font-bold leading-none text-black">
          {plano.nome}
        </h3>
        <p className="mt-3.75 line-clamp-2 text-sm leading-4.75 text-black lg:min-h-9.5">
          {resumoCurto}
        </p>
      </div>

      <div className="mt-5 border-b border-black pb-5.25">
        <p className="flex items-baseline gap-2.25 font-bold leading-none text-black">
          <span className="relative top-1.75 text-[26px]">R$</span>
          <span className="text-[38px]">{precoFormatado}/mês</span>
        </p>
      </div>

      <ul className="mt-6 flex flex-1 flex-col gap-2 text-sm leading-4.75 text-black lg:mt-6.25">
        {beneficios.map((beneficio) => (
          <li key={beneficio} className="flex items-start gap-3">
            <IconeCheck />
            <span>{beneficio}</span>
          </li>
        ))}
      </ul>

      <div className="mt-8 lg:mt-auto">
        <LinkAssinarPlano
          plano={plano.nome.toLowerCase()}
          className={`flex h-12.75 w-full items-center justify-center rounded-[22px] border-2 border-brand text-[17px] transition-colors ${
            destaque
              ? "bg-brand text-white hover:bg-[#6d28d9]"
              : "bg-white text-brand hover:bg-[#f4effe]"
          }`}
        >
          Assinar {plano.nome}
        </LinkAssinarPlano>
      </div>
    </article>
  );
}
