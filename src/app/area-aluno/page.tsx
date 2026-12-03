"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  EVENTO_PESO_ATUALIZADO,
  EVENTO_PROGRESSO_ATUALIZADO,
  formatarPesoKgs,
  obterPesoUsuario,
  salvarPesoUsuario,
} from "@/app/area-aluno/historico/page";
import {
  montarChaveTreinoConcluido,
  obterChaveSemanaDomingo,
  obterRegistrosSemana,
  sincronizarRegistrosBackendNoCache,
} from "@/app/area-aluno/treinos/dia/[dia]/page";
import { Cartao, LinkSeta, PaginaInterna } from "@/components/PainelUI";
import { formatarDuracao, formatarMoeda, resumoSemana } from "@/data/aluno";
import { salvarSessao, useUsuarioLogado } from "@/lib/sessao";
import {
  obterPlanosTreinoAPI,
  obterProgressoAlunoAPI,
  obterUsuarioAPI,
  type DivisaoPlanoTreinoAPI,
  type PlanoTreinoAPI,
  type PlanoTreinoExercicioAPI,
  type UsuarioDetalhes,
} from "@/services/api";

const subscribeVazio = () => () => {};

function subscribePesoStorage(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  window.addEventListener(EVENTO_PESO_ATUALIZADO, onStoreChange);
  window.addEventListener("storage", onStoreChange);

  return () => {
    window.removeEventListener(EVENTO_PESO_ATUALIZADO, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function subscribeProgressoStorage(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  window.addEventListener(EVENTO_PROGRESSO_ATUALIZADO, onStoreChange);
  window.addEventListener("storage", onStoreChange);

  return () => {
    window.removeEventListener(EVENTO_PROGRESSO_ATUALIZADO, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function obterSnapshotPesoStorage(
  usuarioId: string | number | undefined,
): string {
  const peso = obterPesoUsuario(usuarioId);
  return peso !== null ? String(peso) : "";
}

function gerarLetraDia(dia: number): string {
  if (!Number.isInteger(dia) || dia < 1) return "A";
  if (dia <= 26) return String.fromCharCode(64 + dia);
  return String(dia);
}

function ordenarExercicios(
  lista: PlanoTreinoExercicioAPI[],
): PlanoTreinoExercicioAPI[] {
  return [...lista].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
}

function obterDivisoesDoPlano(
  plano: PlanoTreinoAPI | null,
): DivisaoPlanoTreinoAPI[] {
  if (!plano) return [];

  if (Array.isArray(plano.divisoes) && plano.divisoes.length > 0) {
    return [...plano.divisoes]
      .sort((a, b) => a.dia - b.dia)
      .map((div) => {
        const letra = div.letra || gerarLetraDia(div.dia);
        return {
          ...div,
          letra,
          codigo: div.codigo || `Treino ${letra}`,
          titulo: div.titulo || div.codigo || `Treino ${letra}`,
          exercicios: ordenarExercicios(div.exercicios ?? []),
        };
      });
  }

  const exercicios = plano.exercicios ?? [];
  if (exercicios.length === 0) return [];

  const grupos = new Map<number, DivisaoPlanoTreinoAPI>();

  for (const item of exercicios) {
    const dia = typeof item.dia === "number" && item.dia > 0 ? item.dia : 1;
    const letra = gerarLetraDia(dia);
    const codigo = `Treino ${letra}`;

    let grupo = grupos.get(dia);
    if (!grupo) {
      grupo = {
        dia,
        letra,
        codigo,
        titulo: item.tituloDia?.trim() || codigo,
        exercicios: [],
      };
      grupos.set(dia, grupo);
    } else if (
      grupo.titulo === codigo &&
      item.tituloDia &&
      item.tituloDia.trim()
    ) {
      grupo.titulo = item.tituloDia.trim();
    }

    grupo.exercicios.push(item);
  }

  return Array.from(grupos.values())
    .sort((a, b) => a.dia - b.dia)
    .map((grupo) => ({
      ...grupo,
      exercicios: ordenarExercicios(grupo.exercicios),
    }));
}

function formatarDataCurta(data: Date): string {
  const dia = String(data.getDate()).padStart(2, "0");
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  return `${dia}/${mes}`;
}

function formatarChaveIso(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function obterPeriodoSemana(dataBase: Date = new Date()): string {
  const hoje = new Date(
    dataBase.getFullYear(),
    dataBase.getMonth(),
    dataBase.getDate(),
  );

  const domingo = new Date(hoje);
  domingo.setDate(hoje.getDate() - hoje.getDay());

  const sabado = new Date(domingo);
  sabado.setDate(domingo.getDate() + 6);

  return `${formatarDataCurta(domingo)} a ${formatarDataCurta(sabado)}`;
}

export default function AreaDoAlunoPage() {
  const router = useRouter();
  const usuarioSessao = useUsuarioLogado();
  const [usuario, setUsuario] = useState<UsuarioDetalhes | null>(null);
  const [planosTreino, setPlanosTreino] = useState<PlanoTreinoAPI[]>([]);
  const [carregandoTreinos, setCarregandoTreinos] = useState(false);
  const [erroTreinos, setErroTreinos] = useState<string | null>(null);

  const montado = useSyncExternalStore(
    subscribeVazio,
    () => true,
    () => false,
  );

  const [dataReferencia, setDataReferencia] = useState<Date>(() => new Date());

  useEffect(() => {
    if (!montado) return;

    const intervalo = window.setInterval(() => {
      const agora = new Date();
      setDataReferencia((anterior) =>
        obterChaveSemanaDomingo(anterior) !== obterChaveSemanaDomingo(agora) ||
        formatarChaveIso(anterior) !== formatarChaveIso(agora)
          ? agora
          : anterior,
      );
    }, 60_000);

    return () => window.clearInterval(intervalo);
  }, [montado]);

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

  const usuarioId = montado
    ? (usuarioSessao?.id ?? sessaoStorageId)
    : undefined;

  const snapshotPesoStorage = useSyncExternalStore(
    subscribePesoStorage,
    () => obterSnapshotPesoStorage(usuarioId),
    () => "",
  );

  useSyncExternalStore(
    subscribeProgressoStorage,
    () => "",
    () => "",
  );

  const pesoSalvo =
    montado && usuarioId !== undefined && snapshotPesoStorage !== ""
      ? Number(snapshotPesoStorage)
      : null;
  const pesoExibido = montado ? formatarPesoKgs(pesoSalvo) : "Não informado";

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
      setCarregandoTreinos(true);
      setErroTreinos(null);

      try {
        const [dados, planos, progresso] = await Promise.all([
          obterUsuarioAPI(usuarioId!),
          obterPlanosTreinoAPI(Number(usuarioId)).catch(() => []),
          obterProgressoAlunoAPI(usuarioId!).catch(() => null),
        ]);
        if (!ativo) return;

        setUsuario(dados);
        setPlanosTreino(Array.isArray(planos) ? planos : []);

        if (progresso) {
          sincronizarRegistrosBackendNoCache(
            usuarioId!,
            progresso.registros ?? [],
          );
          salvarPesoUsuario(usuarioId!, progresso.pesoKg);
          window.dispatchEvent(new Event(EVENTO_PROGRESSO_ATUALIZADO));
        }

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
        if (ativo) {
          setErroTreinos(
            e instanceof Error
              ? e.message
              : "Não foi possível carregar seus treinos agora.",
          );
        }
      } finally {
        if (ativo) {
          setCarregandoTreinos(false);
        }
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

  const planoTreinoAtual =
    planosTreino.find((p) => p.ativo) || planosTreino[0] || null;
  const divisoesTreino = obterDivisoesDoPlano(planoTreinoAtual);

  const periodoSemana = obterPeriodoSemana(dataReferencia);
  const metaSemana = resumoSemana.meta > 0 ? resumoSemana.meta : 5;
  const registrosSemana =
    montado && usuarioId !== undefined
      ? obterRegistrosSemana(usuarioId, dataReferencia)
      : [];
  const conclusoesRegistradas = registrosSemana.filter(
    (item) => item.tipo !== "cardio",
  ).length;
  const treinosConcluidosExibidos = Math.min(conclusoesRegistradas, metaSemana);

  const totalSegundosSemana = registrosSemana.reduce(
    (acc, item) => acc + (item.duracaoSeg || 0),
    0,
  );
  const tempoSemanaMinutos =
    totalSegundosSemana > 0
      ? Math.max(1, Math.round(totalSegundosSemana / 60))
      : 0;

  const totalKcalSemana = registrosSemana.reduce(
    (acc, item) => acc + (item.caloriasKcal || 0),
    0,
  );
  const caloriasSemanaExibidas = `${totalKcalSemana} kcal`;

  return (
    <PaginaInterna
      voltar={{ href: "/", rotulo: "Voltar para a página inicial" }}
      titulo={montado ? `Olá, ${nomeUsuario}!` : "Olá!"}
      subtitulo="Seu treino, sua semana e seus próximos passos em um só lugar."
    >
      {/* ============ GRID PRINCIPAL (2 COLUNAS NO DESKTOP) ============ */}
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        {/* Coluna Esquerda — Treinos por divisão */}
        <Cartao titulo="Treinos" classeCabecalho="mb-5">
          {planoTreinoAtual?.nome && (
            <p className="mb-4 text-sm font-medium text-gray-700">
              {planoTreinoAtual.nome}
            </p>
          )}

          {carregandoTreinos ? (
            <p className="py-4 text-base text-gray-700">
              Carregando seus treinos...
            </p>
          ) : erroTreinos ? (
            <p className="py-4 text-base font-medium text-red-700">
              {erroTreinos}
            </p>
          ) : divisoesTreino.length === 0 ? (
            <div className="py-4 text-base text-gray-700">
              <p className="font-semibold text-dark">
                Você ainda não tem um plano de treino vinculado à sua conta.
              </p>
              <p className="mt-1 text-sm text-gray-700">
                Fale com seu profissional ou com a equipe RiseFit para montar
                seu treino personalizado.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200 border-t border-b border-gray-200">
              {divisoesTreino.map((divisao) => {
                const rotuloPrincipal =
                  divisao.codigo || `Treino ${divisao.letra}`;
                const subtituloDivisao =
                  divisao.titulo &&
                  divisao.titulo.trim().toLowerCase() !==
                    rotuloPrincipal.trim().toLowerCase()
                    ? divisao.titulo.trim()
                    : null;
                const hrefTreino = planoTreinoAtual?.id
                  ? `/area-aluno/treinos/dia/${divisao.dia}?planoId=${planoTreinoAtual.id}`
                  : `/area-aluno/treinos/dia/${divisao.dia}`;

                const treinoConcluido =
                  montado && usuarioId !== undefined
                    ? Boolean(
                        localStorage.getItem(
                          montarChaveTreinoConcluido(
                            usuarioId,
                            planoTreinoAtual?.id,
                            divisao.dia,
                          ),
                        ),
                      ) ||
                      registrosSemana.some(
                        (r) => r.tipo !== "cardio" && r.dia === divisao.dia,
                      )
                    : false;

                return (
                  <div key={divisao.dia} className="py-3">
                    <Link
                      href={hrefTreino}
                      className="flex w-full items-center justify-between gap-3 bg-gray-50 px-4 py-3.5 text-left text-dark transition-colors hover:bg-gray-100"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-dark">
                          {rotuloPrincipal}
                        </span>
                        {subtituloDivisao && (
                          <span className="text-sm font-medium text-gray-700">
                            — {subtituloDivisao}
                          </span>
                        )}
                        {treinoConcluido && (
                          <span
                            aria-label="Treino concluído"
                            title="Treino concluído"
                            className="inline-flex items-center text-brand"
                          >
                            <svg
                              viewBox="0 0 20 20"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="h-4 w-4"
                              aria-hidden="true"
                            >
                              <path d="M4.5 10.5l3.5 3.5 7.5-8" />
                            </svg>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-sm font-semibold text-gray-800">
                        <span>
                          {divisao.exercicios.length}{" "}
                          {divisao.exercicios.length === 1
                            ? "exercício"
                            : "exercícios"}
                        </span>
                        <ChevronRightIcon />
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </Cartao>

        {/* Coluna Direita — Resumo da semana */}
        <Cartao titulo="Resumo da semana" classeCabecalho="mb-5">
          <div className="flex items-center gap-5 sm:gap-6">
            <ProgressRing atual={treinosConcluidosExibidos} meta={metaSemana} />
            <div>
              <p className="text-base font-bold text-dark">
                Treinos concluídos
              </p>
              <p className="mt-0.5 text-sm font-medium text-gray-700">
                {periodoSemana}
              </p>
            </div>
          </div>

          <ul className="mt-6 divide-y divide-gray-200/80 border-t border-gray-200/80">
            <ResumoItem
              icone={<ClockIcon />}
              rotulo="Tempo de treino"
              valor={formatarDuracao(tempoSemanaMinutos)}
            />
            <ResumoItem
              icone={<FlameIcon />}
              rotulo="Calorias queimadas"
              valor={caloriasSemanaExibidas}
            />
            <ResumoItem
              icone={<ScaleIcon />}
              rotulo="Peso atual"
              valor={pesoExibido}
            />
          </ul>

          <div className="mt-4">
            <LinkSeta href="/area-aluno/historico">Ver detalhes</LinkSeta>
          </div>
        </Cartao>
      </div>

      {/* ============ BLOCO INFERIOR — MEU PLANO ============ */}
      <Cartao titulo="Meu plano" className="mt-6" classeCabecalho="mb-4">
        <dl className="space-y-3 text-base">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <dt className="font-medium text-gray-700">
              {plano?.nome || "Nenhum plano ativo"}
            </dt>
            <dd className="text-lg font-bold text-dark">{precoFormatado}</dd>
          </div>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <dt className="font-medium text-gray-700">Situação</dt>
            <dd className="text-lg font-bold text-dark">{situacaoPlano}</dd>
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
      <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
        <span className="shrink-0 text-gray-800">{icone}</span>
        <span>{rotulo}</span>
      </div>
      <p className="mt-1 pl-6 text-lg font-bold text-dark">{valor}</p>
    </li>
  );
}

function ChevronRightIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4 shrink-0 text-gray-700"
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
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
