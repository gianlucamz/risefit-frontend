"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Cartao, PaginaInterna } from "@/components/PainelUI";
import { useUsuarioLogado } from "@/lib/sessao";
import {
  obterPlanosTreinoAPI,
  registrarConclusaoProgressoAPI,
  type DivisaoPlanoTreinoAPI,
  type PlanoTreinoAPI,
  type PlanoTreinoExercicioAPI,
} from "@/services/api";

const subscribeVazio = () => () => {};

/* ---------- Interfaces e Helpers de Formatação ---------- */

export interface RegistroConclusaoSemana {
  id: string;
  concluidoEm: string;
  duracaoSeg: number;
  caloriasKcal?: number;
  tipo?: "treino" | "cardio";
  dia?: number;
  codigoTreino?: string;
  planoId?: number;
  chaveSemana?: string;
}

interface ResultadoPlano {
  chaveUsuario: string;
  plano: PlanoTreinoAPI | null;
  erro: string | null;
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

function formatarDescanso(segundos?: number | null): string {
  if (segundos === null || segundos === undefined) return "Não informado";
  if (segundos < 60) return `${segundos}s`;
  const min = Math.floor(segundos / 60);
  const seg = segundos % 60;
  return seg > 0 ? `${min}min ${seg}s` : `${min}min`;
}

function obterDescricaoExecucao(item: PlanoTreinoExercicioAPI): string {
  const passoAPasso = item.exercicio?.passoAPasso?.trim();
  if (passoAPasso) return passoAPasso;

  const descricao = item.exercicio?.descricao?.trim();
  if (descricao) return descricao;

  return "Execute o movimento com amplitude controlada, postura estável e respiração contínua.";
}

function chaveChaveExercicio(
  item: PlanoTreinoExercicioAPI,
  indice: number,
): string {
  return String(
    item.id ?? `${item.exercicioId}-${item.ordem ?? indice + 1}-${indice}`,
  );
}

function calcularTempoDecorridoSeg(inicioMs: number | null): number {
  if (inicioMs === null) return 0;
  return Math.max(1, Math.round((Date.now() - inicioMs) / 1000));
}

function gerarIdRegistro(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/* ---------- Storage e Histórico Semanal ---------- */

export function montarChaveTreinoConcluido(
  usuarioId: string | number,
  planoId: number | string | undefined,
  dia: number,
): string {
  return `risefit_treino_concluido_${usuarioId}_${planoId ?? "padrao"}_dia_${dia}`;
}

export function obterChaveSemanaDomingo(dataBase: Date = new Date()): string {
  const referencia = new Date(
    dataBase.getFullYear(),
    dataBase.getMonth(),
    dataBase.getDate(),
  );
  referencia.setDate(referencia.getDate() - referencia.getDay());

  const ano = referencia.getFullYear();
  const mes = String(referencia.getMonth() + 1).padStart(2, "0");
  const dia = String(referencia.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

export function montarChaveHistoricoSemana(
  usuarioId: string | number,
  dataBase: Date = new Date(),
): string {
  return `risefit_conclusoes_semana_${usuarioId}_${obterChaveSemanaDomingo(dataBase)}`;
}

export function obterRegistrosSemana(
  usuarioId: string | number,
  dataBase: Date = new Date(),
): RegistroConclusaoSemana[] {
  if (typeof window === "undefined") return [];
  const chave = montarChaveHistoricoSemana(usuarioId, dataBase);
  const agoraIso = new Date().toISOString();

  try {
    const raw = localStorage.getItem(chave);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map((item): RegistroConclusaoSemana | null => {
        if (typeof item === "string") {
          return {
            id: item,
            concluidoEm: agoraIso,
            duracaoSeg: 0,
          };
        }
        if (item && typeof item === "object" && !Array.isArray(item)) {
          const obj = item as Record<string, unknown>;
          return {
            id: typeof obj.id === "string" ? obj.id : gerarIdRegistro(),
            concluidoEm:
              typeof obj.concluidoEm === "string" ? obj.concluidoEm : agoraIso,
            duracaoSeg:
              typeof obj.duracaoSeg === "number" &&
              Number.isFinite(obj.duracaoSeg) &&
              obj.duracaoSeg >= 0
                ? Math.round(obj.duracaoSeg)
                : 0,
            caloriasKcal:
              typeof obj.caloriasKcal === "number" &&
              Number.isFinite(obj.caloriasKcal) &&
              obj.caloriasKcal >= 0
                ? Math.round(obj.caloriasKcal)
                : 0,
            tipo:
              obj.tipo === "cardio" || obj.tipo === "treino"
                ? obj.tipo
                : undefined,
            dia: typeof obj.dia === "number" ? obj.dia : undefined,
            codigoTreino:
              typeof obj.codigoTreino === "string"
                ? obj.codigoTreino
                : undefined,
            planoId: typeof obj.planoId === "number" ? obj.planoId : undefined,
            chaveSemana:
              typeof obj.chaveSemana === "string" ? obj.chaveSemana : undefined,
          };
        }
        return null;
      })
      .filter((item): item is RegistroConclusaoSemana => item !== null);
  } catch {
    return [];
  }
}

export function registrarConclusaoNaSemana(
  usuarioId: string | number,
  duracaoSeg: number,
  metaTreino?: {
    dia?: number;
    codigoTreino?: string;
    caloriasKcal?: number;
    tipo?: "treino" | "cardio";
    planoId?: number;
    id?: string;
    concluidoEm?: string;
    chaveSemana?: string;
  },
  dataBase: Date = new Date(),
): RegistroConclusaoSemana[] {
  if (typeof window === "undefined") return [];
  const chave = montarChaveHistoricoSemana(usuarioId, dataBase);
  const atuais = obterRegistrosSemana(usuarioId, dataBase);

  const novoRegistro: RegistroConclusaoSemana = {
    id: metaTreino?.id || gerarIdRegistro(),
    concluidoEm: metaTreino?.concluidoEm || new Date().toISOString(),
    duracaoSeg: Math.max(0, Math.round(duracaoSeg)),
    caloriasKcal:
      metaTreino?.caloriasKcal !== undefined &&
      Number.isFinite(metaTreino.caloriasKcal) &&
      metaTreino.caloriasKcal > 0
        ? Math.round(metaTreino.caloriasKcal)
        : 0,
    tipo: metaTreino?.tipo ?? "treino",
    dia: metaTreino?.dia,
    codigoTreino: metaTreino?.codigoTreino,
    planoId: metaTreino?.planoId,
    chaveSemana: metaTreino?.chaveSemana,
  };

  if (atuais.some((r) => r.id === novoRegistro.id)) {
    return atuais;
  }

  const atualizado = [...atuais, novoRegistro];
  localStorage.setItem(chave, JSON.stringify(atualizado));
  return atualizado;
}

export function sincronizarRegistrosBackendNoCache(
  usuarioId: string | number,
  registros: RegistroConclusaoSemana[],
): void {
  if (typeof window === "undefined") return;

  const prefixoUsuario = `risefit_conclusoes_semana_${usuarioId}_`;
  const chavesAntigas: string[] = [];

  for (let i = 0; i < localStorage.length; i += 1) {
    const chave = localStorage.key(i);
    if (chave && chave.startsWith(prefixoUsuario)) {
      chavesAntigas.push(chave);
    }
  }
  for (const chave of chavesAntigas) {
    localStorage.removeItem(chave);
  }

  const agrupados = new Map<string, RegistroConclusaoSemana[]>();
  for (const reg of registros) {
    const dataRef = new Date(reg.concluidoEm);
    const chaveSemana =
      reg.chaveSemana ||
      obterChaveSemanaDomingo(
        Number.isNaN(dataRef.getTime()) ? new Date() : dataRef,
      );
    const chaveStorage = `${prefixoUsuario}${chaveSemana}`;
    const lista = agrupados.get(chaveStorage) ?? [];
    lista.push(reg);
    agrupados.set(chaveStorage, lista);
  }

  for (const [chaveStorage, lista] of agrupados.entries()) {
    localStorage.setItem(chaveStorage, JSON.stringify(lista));
  }
}

/* ---------- Página ---------- */

export default function TreinoDoDiaPage() {
  const router = useRouter();
  const params = useParams<{ dia: string }>();
  const searchParams = useSearchParams();
  const usuarioSessao = useUsuarioLogado();

  const diaParam = Number(params?.dia);
  const diaAlvo = Number.isInteger(diaParam) && diaParam > 0 ? diaParam : 1;
  const planoIdQuery = Number(searchParams.get("planoId"));

  const botaoConcluirTreinoRef = useRef<HTMLButtonElement | null>(null);
  const [resultado, setResultado] = useState<ResultadoPlano | null>(null);
  const [treinoIniciado, setTreinoIniciado] = useState(false);
  const [concluidos, setConcluidos] = useState<Record<string, boolean>>({});
  const [prontoParaConcluirTreino, setProntoParaConcluirTreino] =
    useState(false);
  const [inicioTreinoMs, setInicioTreinoMs] = useState<number | null>(null);

  const [caloriasCardio, setCaloriasCardio] = useState("");
  const [cardioRegistradoKcal, setCardioRegistradoKcal] = useState<
    number | null
  >(null);
  const [feedbackCardio, setFeedbackCardio] = useState<string | null>(null);

  const montado = useSyncExternalStore(
    subscribeVazio,
    () => true,
    () => false,
  );

  let sessaoStorageId: string | number | undefined;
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
        }
      } catch {
        temSessaoStorage = false;
      }
    }
  }

  const usuarioId = montado
    ? (usuarioSessao?.id ?? sessaoStorageId)
    : undefined;
  const chaveUsuario = usuarioId !== undefined ? String(usuarioId) : "";

  useEffect(() => {
    if (!montado) return;

    const temSessao = Boolean(usuarioId) || temSessaoStorage;
    if (!temSessao) {
      router.push("/login");
      return;
    }

    if (!usuarioId) return;

    let ativo = true;
    const chaveAtual = String(usuarioId);

    async function carregarPlano() {
      try {
        const planos = await obterPlanosTreinoAPI(Number(usuarioId));
        if (!ativo) return;

        const lista = Array.isArray(planos) ? planos : [];
        const escolhido =
          (Number.isInteger(planoIdQuery) && planoIdQuery > 0
            ? lista.find((p) => p.id === planoIdQuery)
            : null) ||
          lista.find((p) => p.ativo) ||
          lista[0] ||
          null;

        setResultado({
          chaveUsuario: chaveAtual,
          plano: escolhido,
          erro: null,
        });
      } catch (e) {
        if (!ativo) return;
        setResultado({
          chaveUsuario: chaveAtual,
          plano: null,
          erro:
            e instanceof Error
              ? e.message
              : "Não foi possível carregar os exercícios deste treino.",
        });
      }
    }

    carregarPlano();

    return () => {
      ativo = false;
    };
  }, [montado, usuarioId, temSessaoStorage, planoIdQuery, router]);

  const resultadoAtual =
    chaveUsuario && resultado?.chaveUsuario === chaveUsuario ? resultado : null;
  const carregando = !montado || (Boolean(chaveUsuario) && !resultadoAtual);
  const erro = resultadoAtual?.erro ?? null;
  const planoTreino = resultadoAtual?.plano ?? null;

  const divisoes = obterDivisoesDoPlano(planoTreino);
  const divisaoAtual =
    divisoes.find((d) => d.dia === diaAlvo) || divisoes[0] || null;
  const diaEfetivo = divisaoAtual?.dia ?? diaAlvo;

  const letraAtual = divisaoAtual?.letra || gerarLetraDia(diaEfetivo);
  const codigoTreino = divisaoAtual?.codigo || `Treino ${letraAtual}`;
  const tituloDia =
    divisaoAtual?.titulo &&
    divisaoAtual.titulo.trim().toLowerCase() !==
      codigoTreino.trim().toLowerCase()
      ? divisaoAtual.titulo.trim()
      : null;

  const exercicios = divisaoAtual?.exercicios ?? [];
  const totalExerciciosConcluidos = exercicios.filter((item, idx) =>
    Boolean(concluidos[chaveChaveExercicio(item, idx)]),
  ).length;

  const cardioConcluido = cardioRegistradoKcal !== null;
  const cardioBloqueado = !treinoIniciado || cardioConcluido;

  const temDivisaoAtiva = Boolean(divisaoAtual);
  const totalItensSessao = temDivisaoAtiva ? exercicios.length + 1 : 1;
  const totalItensConcluidos =
    totalExerciciosConcluidos + (cardioConcluido ? 1 : 0);

  function marcarDiaComoFeito() {
    if (usuarioId === undefined) return;
    const chaveStorage = montarChaveTreinoConcluido(
      usuarioId,
      planoTreino?.id,
      diaEfetivo,
    );
    localStorage.setItem(chaveStorage, new Date().toISOString());
  }

  function rolarParaBotaoConcluir() {
    requestAnimationFrame(() => {
      botaoConcluirTreinoRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    });
  }

  function handleIniciarTreino() {
    setInicioTreinoMs(Date.now());
    setTreinoIniciado(true);
    setProntoParaConcluirTreino(false);
    setCardioRegistradoKcal(null);
    setCaloriasCardio("");
    setFeedbackCardio(null);
  }

  function handleReiniciarTreino() {
    setConcluidos({});
    setTreinoIniciado(false);
    setInicioTreinoMs(null);
    setProntoParaConcluirTreino(false);
    setCardioRegistradoKcal(null);
    setCaloriasCardio("");
    setFeedbackCardio(null);
  }

  function handleAlternarConclusao(chave: string) {
    if (!treinoIniciado || exercicios.length === 0) return;

    const chavesExercicios = exercicios.map((item, idx) =>
      chaveChaveExercicio(item, idx),
    );
    const jaEstavaConcluido = Boolean(concluidos[chave]);
    const proximoEstado = {
      ...concluidos,
      [chave]: !jaEstavaConcluido,
    };

    setConcluidos(proximoEstado);

    const algumExercicioConcluido = chavesExercicios.some((k) =>
      Boolean(proximoEstado[k]),
    );
    const todosExerciciosConcluidosAgora = chavesExercicios.every((k) =>
      Boolean(proximoEstado[k]),
    );
    const todosItensConcluidosAgora =
      todosExerciciosConcluidosAgora && cardioConcluido;

    if (algumExercicioConcluido || cardioConcluido) {
      setProntoParaConcluirTreino(true);
      marcarDiaComoFeito();

      if (!jaEstavaConcluido && todosItensConcluidosAgora) {
        rolarParaBotaoConcluir();
      }
    } else {
      setProntoParaConcluirTreino(false);
    }
  }

  async function handleConcluirTreino() {
    marcarDiaComoFeito();
    if (usuarioId !== undefined) {
      const tempoFinalSeg = calcularTempoDecorridoSeg(inicioTreinoMs);
      const idLocal = gerarIdRegistro();
      const concluidoEmLocal = new Date().toISOString();

      registrarConclusaoNaSemana(usuarioId, tempoFinalSeg, {
        id: idLocal,
        concluidoEm: concluidoEmLocal,
        planoId: planoTreino?.id,
        dia: diaEfetivo,
        codigoTreino,
        tipo: "treino",
      });

      try {
        await registrarConclusaoProgressoAPI(usuarioId, {
          planoId: planoTreino?.id,
          dia: diaEfetivo,
          codigoTreino,
          tipo: "treino",
          duracaoSeg: tempoFinalSeg,
          caloriasKcal: 0,
        });
      } catch {
        // Cache local já registrado; sincroniza na próxima leitura
      }
    }
    router.push("/area-aluno");
  }

  async function handleRegistrarCardio(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!treinoIniciado || cardioConcluido || usuarioId === undefined) return;

    const valorNumerico = Number(caloriasCardio.replace(",", "."));
    if (!Number.isFinite(valorNumerico) || valorNumerico <= 0) {
      setFeedbackCardio("Informe um valor de calorias (kcal) maior que zero.");
      return;
    }

    const kcalArredondadas = Math.round(valorNumerico);
    registrarConclusaoNaSemana(usuarioId, 0, {
      planoId: planoTreino?.id,
      dia: diaEfetivo,
      codigoTreino: "Cardio",
      caloriasKcal: kcalArredondadas,
      tipo: "cardio",
    });

    try {
      await registrarConclusaoProgressoAPI(usuarioId, {
        planoId: planoTreino?.id,
        dia: diaEfetivo,
        codigoTreino: "Cardio",
        tipo: "cardio",
        duracaoSeg: 0,
        caloriasKcal: kcalArredondadas,
      });
    } catch {
      // Cache local já registrado; sincroniza na próxima leitura
    }

    marcarDiaComoFeito();
    setCardioRegistradoKcal(kcalArredondadas);
    setCaloriasCardio("");
    setProntoParaConcluirTreino(true);
    setFeedbackCardio(
      `${kcalArredondadas} kcal adicionadas ao resumo da semana.`,
    );

    const todosExerciciosJaConcluidos = exercicios.every((item, idx) =>
      Boolean(concluidos[chaveChaveExercicio(item, idx)]),
    );

    if (todosExerciciosJaConcluidos) {
      rolarParaBotaoConcluir();
    }
  }

  if (!montado) return null;

  return (
    <PaginaInterna
      voltar={{ href: "/area-aluno", rotulo: "Voltar para Área do Aluno" }}
      titulo={tituloDia ? `${codigoTreino} — ${tituloDia}` : codigoTreino}
      subtitulo={
        planoTreino?.nome
          ? `${planoTreino.nome} • ${exercicios.length} ${
              exercicios.length === 1 ? "exercício" : "exercícios"
            }`
          : "Acompanhe a execução e o progresso dos exercícios deste treino."
      }
    >
      <div className="space-y-6">
        <Cartao titulo={`Exercícios — ${codigoTreino}`} classeCabecalho="mb-5">
          {carregando ? (
            <p className="py-4 text-base text-gray-800">
              Carregando exercícios do treino...
            </p>
          ) : erro ? (
            <p className="py-4 text-base font-medium text-red-700">{erro}</p>
          ) : !divisaoAtual || exercicios.length === 0 ? (
            <div className="py-4 text-base text-gray-800">
              <p className="font-semibold text-dark">
                Nenhum exercício encontrado para este treino.
              </p>
              <p className="mt-1 text-sm font-medium text-gray-700">
                Volte para a Área do Aluno para escolher outra divisão.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Barra de controle */}
              <div className="flex flex-col justify-between gap-3 border border-gray-200 bg-gray-50 p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-base font-bold text-dark">
                    {prontoParaConcluirTreino
                      ? "Treino pronto para concluir"
                      : treinoIniciado
                        ? "Treino em andamento"
                        : "Treino não iniciado"}
                  </p>

                  <p className="mt-0.5 text-sm font-medium text-gray-800">
                    {prontoParaConcluirTreino
                      ? `Concluídos: ${totalItensConcluidos} de ${totalItensSessao} itens — clique em Concluir treino para voltar.`
                      : treinoIniciado
                        ? `Concluídos: ${totalItensConcluidos} de ${totalItensSessao} itens`
                        : null}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {!treinoIniciado ? (
                    <button
                      type="button"
                      onClick={handleIniciarTreino}
                      className="cursor-pointer bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6d28d9]"
                    >
                      Iniciar treino
                    </button>
                  ) : prontoParaConcluirTreino ? (
                    <button
                      ref={botaoConcluirTreinoRef}
                      type="button"
                      onClick={handleConcluirTreino}
                      className="cursor-pointer scroll-mt-24 bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6d28d9]"
                    >
                      Concluir treino
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleReiniciarTreino}
                      className="cursor-pointer border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-800 transition-colors hover:bg-gray-100"
                    >
                      Reiniciar sessão
                    </button>
                  )}
                </div>
              </div>

              <ol className="space-y-3.5">
                {exercicios.map((item, indice) => {
                  const chave = chaveChaveExercicio(item, indice);
                  const concluido = Boolean(concluidos[chave]);
                  const nomeExercicio =
                    item.exercicio?.nome || `Exercício #${item.exercicioId}`;
                  const grupoMuscular =
                    item.exercicio?.grupoMuscular ||
                    "Grupo muscular não informado";
                  const descricaoExecucao = obterDescricaoExecucao(item);

                  return (
                    <li
                      key={chave}
                      className={`border p-4 transition-colors ${
                        concluido
                          ? "border-gray-300 bg-gray-200/80 text-gray-700"
                          : "border-gray-200 bg-white"
                      }`}
                    >
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div>
                          <div className="flex flex-wrap items-baseline gap-2">
                            <h2 className="text-lg font-bold text-dark">
                              {item.ordem ?? indice + 1}. {nomeExercicio}
                            </h2>
                            <span className="text-sm font-semibold text-gray-800">
                              - {grupoMuscular}
                            </span>
                          </div>

                          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-gray-800">
                            <span>
                              <strong className="font-bold text-dark">
                                Séries:
                              </strong>{" "}
                              {item.series}
                            </span>
                            <span>
                              <strong className="font-bold text-dark">
                                Repetições:
                              </strong>{" "}
                              {item.repeticoes}
                            </span>
                            {item.carga && item.carga.trim() && (
                              <span>
                                <strong className="font-bold text-dark">
                                  Carga:
                                </strong>{" "}
                                {item.carga.trim()}
                              </span>
                            )}
                            <span>
                              <strong className="font-bold text-dark">
                                Descanso:
                              </strong>{" "}
                              {formatarDescanso(item.descansoSeg)}
                            </span>
                          </div>
                        </div>

                        {treinoIniciado ? (
                          <button
                            type="button"
                            onClick={() => handleAlternarConclusao(chave)}
                            className={`shrink-0 cursor-pointer px-4 py-2 text-sm font-semibold transition-colors ${
                              concluido
                                ? "border border-gray-400 bg-gray-300 text-gray-800 hover:bg-gray-400/70"
                                : "bg-brand text-white hover:bg-[#6d28d9]"
                            }`}
                          >
                            {concluido
                              ? "Exercício concluído"
                              : "Concluir exercício"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled
                            title="Inicie o treino para concluir exercícios"
                            className="shrink-0 cursor-not-allowed border border-gray-300 bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-500"
                          >
                            Concluir exercício
                          </button>
                        )}
                      </div>

                      <div className="mt-3.5 border-t border-gray-300/80 pt-3">
                        <p className="text-base font-bold text-dark">
                          Como executar:
                        </p>
                        <p className="mt-1 whitespace-pre-line text-base leading-7 font-medium text-dark">
                          {descricaoExecucao}
                        </p>
                      </div>

                      {item.observacoes && item.observacoes.trim() && (
                        <p className="mt-2.5 border-l-2 border-gray-400 pl-3 text-sm font-semibold text-gray-800">
                          {item.observacoes.trim()}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </Cartao>

        <Cartao titulo="Cardio" classeCabecalho="mb-4">
          <div
            className={`border p-4 transition-colors ${
              cardioConcluido
                ? "border-gray-300 bg-gray-200/80 text-gray-700"
                : "border-gray-200 bg-gray-50"
            }`}
          >
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-base font-bold text-dark">
                    Registrar calorias de cardio
                  </p>
                  {cardioConcluido && (
                    <span
                      aria-label="Cardio concluído"
                      title="Cardio concluído"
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
                <p className="mt-0.5 text-sm font-medium text-gray-800">
                  {!treinoIniciado
                    ? "Inicie o treino para informar quantas kcal você perdeu no cardio."
                    : cardioConcluido
                      ? `Cardio concluído (${cardioRegistradoKcal} kcal registradas).`
                      : "Informe quantas kcal você perdeu."}
                </p>
              </div>
            </div>

            <form
              onSubmit={handleRegistrarCardio}
              className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <label htmlFor="kcal-cardio" className="sr-only">
                Calorias gastas no cardio (kcal)
              </label>
              <input
                id="kcal-cardio"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                disabled={cardioBloqueado}
                placeholder={
                  cardioConcluido
                    ? `${cardioRegistradoKcal} kcal registradas`
                    : "Ex.: 250 (kcal)"
                }
                value={caloriasCardio}
                onChange={(e) => {
                  setCaloriasCardio(e.target.value);
                  if (feedbackCardio) setFeedbackCardio(null);
                }}
                className={`w-full border px-3.5 py-2.5 text-sm font-medium focus:outline-none sm:max-w-xs ${
                  cardioBloqueado
                    ? "cursor-not-allowed border-gray-300 bg-gray-100 text-gray-500 placeholder:text-gray-500"
                    : "border-gray-300 bg-white text-dark placeholder:text-gray-500 focus:border-brand"
                }`}
              />
              {cardioConcluido ? (
                <button
                  type="button"
                  disabled
                  className="shrink-0 cursor-not-allowed border border-gray-400 bg-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-800"
                >
                  Cardio concluído
                </button>
              ) : !treinoIniciado ? (
                <button
                  type="button"
                  disabled
                  title="Inicie o treino para adicionar kcal de cardio"
                  className="shrink-0 cursor-not-allowed border border-gray-300 bg-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-500"
                >
                  Adicionar kcal
                </button>
              ) : (
                <button
                  type="submit"
                  className="shrink-0 cursor-pointer bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6d28d9]"
                >
                  Adicionar kcal
                </button>
              )}
            </form>

            {feedbackCardio && (
              <p className="mt-2.5 text-sm font-semibold text-brand">
                {feedbackCardio}
              </p>
            )}
          </div>
        </Cartao>
      </div>
    </PaginaInterna>
  );
}
