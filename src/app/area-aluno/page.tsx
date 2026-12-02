"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import ListaExercicios from "@/components/ListaExercicios";
import { Cartao, LinkSeta, PaginaInterna } from "@/components/PainelUI";
import {
  formatarDuracao,
  formatarMoeda,
  resumoSemana,
  treinoDoDia,
} from "@/data/aluno";
import { salvarSessao, useUsuarioLogado } from "@/lib/sessao";
import { obterUsuarioAPI, type UsuarioDetalhes } from "@/services/api";

const subscribeVazio = () => () => {};

export default function AreaDoAlunoPage() {
  const router = useRouter();
  const usuarioSessao = useUsuarioLogado();
  const [usuario, setUsuario] = useState<UsuarioDetalhes | null>(null);

  const montado = useSyncExternalStore(
    subscribeVazio,
    () => true,
    () => false,
  );

  let sessaoStorageId: string | number | undefined;
  let sessaoStorageNome: string | undefined;
  let temSessaoStorage = false;

  if (montado) {
    const raw =
      localStorage.getItem("usuario") || sessionStorage.getItem("usuario");
    if (raw) {
      temSessaoStorage = true;
      try {
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const obj = parsed as Record<string, unknown>;
          if (typeof obj.id === "number" || typeof obj.id === "string") {
            sessaoStorageId = obj.id;
          }
          if (typeof obj.nome === "string" && obj.nome.trim()) {
            sessaoStorageNome = obj.nome.trim();
          }
        }
      } catch {
        temSessaoStorage = false;
      }
    }
  }

  const usuarioId = montado ? (usuarioSessao?.id ?? sessaoStorageId) : undefined;

  useEffect(() => {
    if (!montado) return;

    const temSessao = Boolean(usuarioId) || temSessaoStorage;
    if (!temSessao) {
      router.push("/login");
      return;
    }

    if (!usuarioId) return;

    let ativo = true;

    async function carregarDados() {
      try {
        const dados = await obterUsuarioAPI(usuarioId!);
        if (!ativo) return;

        setUsuario(dados);

        const persistir = Boolean(localStorage.getItem("usuario"));
        const rawAtual =
          localStorage.getItem("usuario") || sessionStorage.getItem("usuario");
        let sessaoAtual: Record<string, unknown> = {};
        if (rawAtual) {
          try {
            const parsed: unknown = JSON.parse(rawAtual);
            if (
              parsed &&
              typeof parsed === "object" &&
              !Array.isArray(parsed)
            ) {
              sessaoAtual = parsed as Record<string, unknown>;
            }
          } catch {
            sessaoAtual = {};
          }
        }

        const tokenAtual =
          localStorage.getItem("token") ??
          sessionStorage.getItem("token") ??
          undefined;

        salvarSessao(
          {
            ...sessaoAtual,
            ...dados,
            cpf: dados.cpf ?? undefined,
            sexo: dados.sexo ?? undefined,
            urlFoto:
              typeof dados.urlFoto === "string" ? dados.urlFoto : undefined,
            plano: undefined,
            planoId: undefined,
          },
          tokenAtual,
          persistir,
        );
      } catch (e) {
        console.error("Erro ao carregar dados do aluno:", e);
      }
    }

    carregarDados();

    return () => {
      ativo = false;
    };
  }, [montado, usuarioId, temSessaoStorage, router]);

  const nomeUsuario =
    usuario?.nome?.trim() ||
    (typeof usuarioSessao?.nome === "string" && usuarioSessao.nome.trim()) ||
    (typeof usuarioSessao?.nomeCompleto === "string" &&
      usuarioSessao.nomeCompleto.trim()) ||
    sessaoStorageNome ||
    "aluno";

  const assinaturasDisponiveis = usuario
    ? usuario.assinaturas || []
    : ((usuarioSessao?.assinaturas as UsuarioDetalhes["assinaturas"]) ?? []);

  const assinaturaAtiva =
    assinaturasDisponiveis.find((a) => a.status === "ATIVA") || null;
  const assinaturaPendente =
    assinaturasDisponiveis.find((a) => a.status === "PENDENTE") || null;
  const assinaturaExibida = assinaturaAtiva || assinaturaPendente;
  const plano = assinaturaExibida?.plano || usuario?.plano || null;

  const situacaoPlano = assinaturaAtiva
    ? "Ativo"
    : assinaturaPendente
      ? "Pendente"
      : usuario?.plano
        ? "Ativo"
        : "Sem plano";

  const precoFormatado =
    plano?.preco !== undefined &&
    plano?.preco !== null &&
    Number.isFinite(Number(plano.preco))
      ? `${formatarMoeda(Number(plano.preco))}/mês`
      : "—";

  return (
    <PaginaInterna
      voltar={{ href: "/", rotulo: "Voltar para a página inicial" }}
      titulo={montado ? `Olá, ${nomeUsuario}!` : "Olá!"}
      subtitulo="Seu treino, sua semana e seus próximos passos em um só lugar."
    >
      {/* ============ GRID PRINCIPAL (2 COLUNAS NO DESKTOP) ============ */}
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        {/* Coluna Esquerda — Meu treino de hoje */}
        <Cartao titulo="Meu treino de hoje" classeCabecalho="mb-4">
          <p className="text-base text-dark">
            {treinoDoDia.titulo} ({treinoDoDia.foco})
          </p>
          <p className="mt-2 text-xs text-gray-500">
            {treinoDoDia.diaSemana}, {treinoDoDia.dataLonga}
          </p>

          <div className="mt-5">
            <ListaExercicios
              exercicios={treinoDoDia.exercicios}
              hrefTreino={`/area-aluno/treinos/${treinoDoDia.id}`}
            />
          </div>
        </Cartao>

        {/* Coluna Direita — Resumo da semana */}
        <Cartao titulo="Resumo da semana" classeCabecalho="mb-5">
          <div className="flex items-center gap-5 sm:gap-6">
            <ProgressRing
              atual={resumoSemana.concluidos}
              meta={resumoSemana.meta}
            />
            <div>
              <p className="text-base font-bold text-dark">
                Treinos concluídos
              </p>
              <p className="mt-0.5 text-xs text-gray-500">
                {resumoSemana.periodo}
              </p>
            </div>
          </div>

          <ul className="mt-6 divide-y divide-gray-200/80 border-t border-gray-200/80">
            <ResumoItem
              icone={<ClockIcon />}
              rotulo="Tempo de treino"
              valor={formatarDuracao(resumoSemana.tempoMin)}
            />
            <ResumoItem
              icone={<FlameIcon />}
              rotulo="Calorias queimadas"
              valor={resumoSemana.calorias}
            />
            <ResumoItem
              icone={<ScaleIcon />}
              rotulo="Peso atual"
              valor={resumoSemana.peso}
            />
          </ul>

          <div className="mt-4">
            <LinkSeta href="/area-aluno/historico">Ver detalhes</LinkSeta>
          </div>
        </Cartao>
      </div>

      {/* ============ BLOCO INFERIOR — MEU PLANO ============ */}
      <Cartao titulo="Meu plano" className="mt-6" classeCabecalho="mb-4">
        <dl className="space-y-3 text-sm">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <dt className="text-gray-500">
              {plano?.nome || "Nenhum plano ativo"}
            </dt>
            <dd className="text-base font-bold text-dark">{precoFormatado}</dd>
          </div>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <dt className="text-gray-500">Situação</dt>
            <dd className="text-base font-bold text-dark">{situacaoPlano}</dd>
          </div>
        </dl>

        <div className="mt-5">
          <LinkSeta href="/minha-conta">Gerenciar minha assinatura</LinkSeta>
        </div>
      </Cartao>
    </PaginaInterna>
  );
}

/* ---------- Componentes auxiliares ---------- */

function ProgressRing({ atual, meta }: { atual: number; meta: number }) {
  const raio = 54;
  const circunferencia = 2 * Math.PI * raio;
  const progresso = meta > 0 ? Math.min(atual / meta, 1) : 0;

  return (
    <div className="relative h-34 w-34 shrink-0 sm:h-36 sm:w-36">
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
        <circle
          cx="64"
          cy="64"
          r={raio}
          fill="none"
          stroke="#d4d4d8"
          strokeWidth="12"
        />
        {progresso > 0 && (
          <circle
            cx="64"
            cy="64"
            r={raio}
            fill="none"
            stroke="#7c3aed"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circunferencia}
            strokeDashoffset={circunferencia * (1 - progresso)}
          />
        )}
      </svg>
      <p className="absolute inset-0 flex items-center justify-center text-3xl font-bold text-dark">
        {atual}/{meta}
      </p>
    </div>
  );
}

function ResumoItem({
  icone,
  rotulo,
  valor,
}: {
  icone: React.ReactNode;
  rotulo: string;
  valor: string;
}) {
  return (
    <li className="py-4">
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <span className="shrink-0 text-gray-700">{icone}</span>
        <span>{rotulo}</span>
      </div>
      <p className="mt-1 pl-6 text-base font-bold text-dark sm:text-lg">
        {valor}
      </p>
    </li>
  );
}

const iconeBase = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  className: "h-4 w-4",
};

function ClockIcon() {
  return (
    <svg {...iconeBase}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function FlameIcon() {
  return (
    <svg {...iconeBase}>
      <path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.2 2-4.2.3 1.2 1 2 2 2.2C11.5 8.5 11 5.8 12 3z" />
    </svg>
  );
}

function ScaleIcon() {
  return (
    <svg {...iconeBase}>
      <path d="M6 7h12l2 13H4L6 7z" />
      <path d="M9 7a3 3 0 0 1 6 0" />
      <path d="M12 12v3" />
    </svg>
  );
}
