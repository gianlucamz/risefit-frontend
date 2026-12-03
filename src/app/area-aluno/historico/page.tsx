"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  obterChaveSemanaDomingo,
  obterRegistrosSemana,
  sincronizarRegistrosBackendNoCache,
  type RegistroConclusaoSemana,
} from "@/app/area-aluno/treinos/dia/[dia]/page";
import { Cartao, LinkSeta, PaginaInterna } from "@/components/PainelUI";
import { formatarDuracao, resumoSemana } from "@/data/aluno";
import { useUsuarioLogado } from "@/lib/sessao";
import {
  atualizarPesoProgressoAPI,
  obterProgressoAlunoAPI,
  obterUsuarioAPI,
  type UsuarioDetalhes,
} from "@/services/api";

const subscribeVazio = () => () => {};
const MAX_SEMANAS_GRAFICO = 5;
const MAX_SESSOES_RECENTES = 4;
const ALTURA_MAXIMA_BARRA_PX = 110;
const PREFIXO_CHAVE_SEMANA = "risefit_conclusoes_semana_";
const PREFIXO_CHAVE_PESO = "risefit_peso_atual_";
export const EVENTO_PESO_ATUALIZADO = "risefit-peso-atualizado";
export const EVENTO_PROGRESSO_ATUALIZADO = "risefit-progresso-atualizado";

interface PontoEvolucaoSemanal {
  chaveDomingo: string;
  rotulo: string;
  treinos: number;
}

interface SessaoRegistradaItem {
  id: string;
  dataConclusaoLabel: string;
  tituloSessao: string;
  duracaoTexto: string;
  timestampMs: number;
}

export function montarChavePesoUsuario(usuarioId: string | number): string {
  return `${PREFIXO_CHAVE_PESO}${usuarioId}`;
}

export function obterPesoUsuario(
  usuarioId: string | number | undefined,
): number | null {
  if (typeof window === "undefined" || usuarioId === undefined) return null;

  try {
    const raw = localStorage.getItem(montarChavePesoUsuario(usuarioId));
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "number" && Number.isFinite(parsed) && parsed > 0) {
      return Number(parsed.toFixed(1));
    }

    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const obj = parsed as Record<string, unknown>;
      const peso = obj.pesoKg ?? obj.peso;
      if (typeof peso === "number" && Number.isFinite(peso) && peso > 0) {
        return Number(peso.toFixed(1));
      }
    }

    return null;
  } catch {
    return null;
  }
}

export function salvarPesoUsuario(
  usuarioId: string | number,
  pesoKg: number | null,
): number | null {
  if (typeof window === "undefined") return null;

  if (pesoKg === null) {
    localStorage.removeItem(montarChavePesoUsuario(usuarioId));
    window.dispatchEvent(
      new CustomEvent(EVENTO_PESO_ATUALIZADO, {
        detail: { usuarioId: String(usuarioId), pesoKg: null },
      }),
    );
    return null;
  }

  if (!Number.isFinite(pesoKg) || pesoKg <= 0 || pesoKg > 500) return null;

  const pesoFormatado = Number(pesoKg.toFixed(1));
  localStorage.setItem(
    montarChavePesoUsuario(usuarioId),
    JSON.stringify({
      pesoKg: pesoFormatado,
      atualizadoEm: new Date().toISOString(),
    }),
  );

  window.dispatchEvent(
    new CustomEvent(EVENTO_PESO_ATUALIZADO, {
      detail: { usuarioId: String(usuarioId), pesoKg: pesoFormatado },
    }),
  );

  return pesoFormatado;
}

export function formatarPesoKgs(pesoKg: number | null | undefined): string {
  if (
    pesoKg === null ||
    pesoKg === undefined ||
    !Number.isFinite(pesoKg) ||
    pesoKg <= 0
  ) {
    return "Não informado";
  }

  const texto = Number.isInteger(pesoKg)
    ? String(pesoKg)
    : pesoKg.toFixed(1).replace(".", ",");
  return `${texto} kg`;
}

function formatarPesoInput(pesoKg: number): string {
  return Number.isInteger(pesoKg) ? String(pesoKg) : pesoKg.toFixed(1);
}

function formatarDataCurta(data: Date): string {
  const dia = String(data.getDate()).padStart(2, "0");
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  return `${dia}/${mes}`;
}

function formatarDataHoraConclusao(isoString: string): {
  label: string;
  timestampMs: number;
} {
  const data = new Date(isoString);
  if (Number.isNaN(data.getTime())) {
    return { label: "Data indisponível", timestampMs: 0 };
  }

  const dia = String(data.getDate()).padStart(2, "0");
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const horas = String(data.getHours()).padStart(2, "0");
  const minutos = String(data.getMinutes()).padStart(2, "0");

  return {
    label: `${dia}/${mes} às ${horas}:${minutos}`,
    timestampMs: data.getTime(),
  };
}

function formatarDuracaoSessao(duracaoSeg: number): string {
  if (!Number.isFinite(duracaoSeg) || duracaoSeg <= 0) {
    return "< 1 min";
  }
  const minutos = Math.max(1, Math.round(duracaoSeg / 60));
  return formatarDuracao(minutos);
}

function formatarChaveIso(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function obterDomingoLocal(dataBase: Date): Date {
  const domingo = new Date(
    dataBase.getFullYear(),
    dataBase.getMonth(),
    dataBase.getDate(),
  );
  domingo.setDate(domingo.getDate() - domingo.getDay());
  return domingo;
}

function obterPeriodoSemana(dataBase: Date = new Date()): string {
  const domingo = obterDomingoLocal(dataBase);
  const sabado = new Date(domingo);
  sabado.setDate(domingo.getDate() + 6);

  return `${formatarDataCurta(domingo)} a ${formatarDataCurta(sabado)}`;
}

function parseDataSegura(valor: unknown): Date | null {
  if (typeof valor !== "string" || !valor.trim()) return null;
  const parsed = new Date(valor);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function obterDataInicioInscricao(
  usuario: UsuarioDetalhes | null,
  usuarioSessao: unknown,
  fallback: Date,
): Date {
  const candidatos: unknown[] = [];

  const assinaturasUsuario = usuario?.assinaturas ?? [];
  const assinaturaPreferida =
    assinaturasUsuario.find((a) => a.status === "ATIVA") ||
    assinaturasUsuario.find((a) => a.status === "PENDENTE") ||
    assinaturasUsuario[0];

  if (assinaturaPreferida) {
    candidatos.push(assinaturaPreferida.dataInicio);
  }

  if (usuario) {
    candidatos.push(usuario.criadoEm);
  }

  if (
    usuarioSessao &&
    typeof usuarioSessao === "object" &&
    !Array.isArray(usuarioSessao)
  ) {
    const sessaoObj = usuarioSessao as Record<string, unknown>;
    candidatos.push(
      sessaoObj.criadoEm,
      sessaoObj.createdAt,
      sessaoObj.dataCadastro,
    );
  }

  for (const candidato of candidatos) {
    const data = parseDataSegura(candidato);
    if (data) return data;
  }

  return fallback;
}

function montarEvolucaoUltimasSemanas(
  usuarioId: string | number | undefined,
  dataInicioInscricao: Date,
  dataAtual: Date,
): PontoEvolucaoSemanal[] {
  const domingoAtual = obterDomingoLocal(dataAtual);
  const domingoInicioBruto = obterDomingoLocal(dataInicioInscricao);
  const domingoInicio =
    domingoInicioBruto.getTime() > domingoAtual.getTime()
      ? domingoAtual
      : domingoInicioBruto;

  const semanas: Date[] = [];
  const cursor = new Date(domingoInicio);

  while (cursor.getTime() <= domingoAtual.getTime()) {
    semanas.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 7);
  }

  const ultimasCinco = semanas.slice(-MAX_SEMANAS_GRAFICO);

  return ultimasCinco.map((domingo) => {
    const registros =
      usuarioId !== undefined ? obterRegistrosSemana(usuarioId, domingo) : [];

    const totalTreinosConcluidos = registros.filter(
      (item) => item.tipo !== "cardio",
    ).length;

    return {
      chaveDomingo: obterChaveSemanaDomingo(domingo),
      rotulo: obterPeriodoSemana(domingo),
      treinos: totalTreinosConcluidos,
    };
  });
}

function obterUltimosTreinosConcluidos(
  usuarioId: string | number | undefined,
  dataReferencia: Date,
  limite: number = MAX_SESSOES_RECENTES,
): SessaoRegistradaItem[] {
  if (usuarioId === undefined || typeof window === "undefined") return [];

  const prefixoUsuario = `${PREFIXO_CHAVE_SEMANA}${usuarioId}_`;
  const datasSemanas = new Map<string, Date>();

  const domingoAtual = obterDomingoLocal(dataReferencia);
  datasSemanas.set(obterChaveSemanaDomingo(domingoAtual), domingoAtual);

  for (let i = 0; i < localStorage.length; i += 1) {
    const chave = localStorage.key(i);
    if (!chave || !chave.startsWith(prefixoUsuario)) continue;

    const sufixoData = chave.slice(prefixoUsuario.length);
    const partes = sufixoData.split("-").map(Number);
    if (
      partes.length === 3 &&
      partes.every((parte) => Number.isInteger(parte) && parte > 0)
    ) {
      const [ano, mes, dia] = partes;
      const dataDomingo = new Date(ano, mes - 1, dia);
      if (!Number.isNaN(dataDomingo.getTime())) {
        datasSemanas.set(sufixoData, dataDomingo);
      }
    }
  }

  const todosRegistros: RegistroConclusaoSemana[] = [];
  for (const dataDomingo of datasSemanas.values()) {
    const registros = obterRegistrosSemana(usuarioId, dataDomingo).filter(
      (item) => item.tipo !== "cardio",
    );
    todosRegistros.push(...registros);
  }

  return todosRegistros
    .map((registro): SessaoRegistradaItem => {
      const { label, timestampMs } = formatarDataHoraConclusao(
        registro.concluidoEm,
      );
      const tituloSessao =
        registro.codigoTreino?.trim() ||
        (typeof registro.dia === "number"
          ? `Treino Dia ${registro.dia}`
          : "Treino concluído");

      return {
        id: registro.id,
        dataConclusaoLabel: label,
        tituloSessao,
        duracaoTexto: formatarDuracaoSessao(registro.duracaoSeg),
        timestampMs,
      };
    })
    .sort((a, b) => b.timestampMs - a.timestampMs)
    .slice(0, limite);
}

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

export default function HistoricoPage() {
  const router = useRouter();
  const usuarioSessao = useUsuarioLogado();
  const [usuario, setUsuario] = useState<UsuarioDetalhes | null>(null);

  const montado = useSyncExternalStore(
    subscribeVazio,
    () => true,
    () => false,
  );

  const [dataReferencia, setDataReferencia] = useState<Date>(() => new Date());

  useEffect(() => {
    document.title = "Histórico e progresso | RiseFit";
  }, []);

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

  const [rascunhoPeso, setRascunhoPeso] = useState<{
    snapshotBase: string;
    valor: string;
  } | null>(null);
  const [feedbackPeso, setFeedbackPeso] = useState<string | null>(null);
  const [salvandoPeso, setSalvandoPeso] = useState(false);

  const inputPeso =
    rascunhoPeso && rascunhoPeso.snapshotBase === snapshotPesoStorage
      ? rascunhoPeso.valor
      : pesoSalvo !== null
        ? formatarPesoInput(pesoSalvo)
        : "";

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
        const [dados, progresso] = await Promise.all([
          obterUsuarioAPI(usuarioId!),
          obterProgressoAlunoAPI(usuarioId!).catch(() => null),
        ]);
        if (!ativo) return;

        setUsuario(dados);

        if (progresso) {
          sincronizarRegistrosBackendNoCache(
            usuarioId!,
            progresso.registros ?? [],
          );
          salvarPesoUsuario(usuarioId!, progresso.pesoKg);
          window.dispatchEvent(new Event(EVENTO_PROGRESSO_ATUALIZADO));
        }
      } catch {
        // Mantém fallback da sessão local se a consulta falhar
      }
    }

    carregarDados();

    return () => {
      ativo = false;
    };
  }, [montado, usuarioId, temSessaoStorage, router]);

  async function handleSalvarPeso(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (usuarioId === undefined || salvandoPeso) return;

    const valorNumerico = Number(inputPeso.replace(",", ".").trim());
    if (
      !Number.isFinite(valorNumerico) ||
      valorNumerico <= 0 ||
      valorNumerico > 500
    ) {
      setFeedbackPeso("Informe um peso válido em kg (ex.: 72.5).");
      return;
    }

    setSalvandoPeso(true);
    try {
      const resposta = await atualizarPesoProgressoAPI(
        usuarioId,
        valorNumerico,
      );
      const pesoConfirmado =
        resposta.pesoKg !== null && Number.isFinite(resposta.pesoKg)
          ? resposta.pesoKg
          : valorNumerico;

      const salvo = salvarPesoUsuario(usuarioId, pesoConfirmado);
      setRascunhoPeso(null);
      setFeedbackPeso(
        `Peso atualizado para ${formatarPesoKgs(salvo ?? pesoConfirmado)} e exibido na Área do Aluno.`,
      );
    } catch (err) {
      setFeedbackPeso(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar o peso no servidor.",
      );
    } finally {
      setSalvandoPeso(false);
    }
  }

  const periodoSemana = obterPeriodoSemana(dataReferencia);
  const metaSemana = resumoSemana.meta > 0 ? resumoSemana.meta : 5;

  const registrosSemana =
    montado && usuarioId !== undefined
      ? obterRegistrosSemana(usuarioId, dataReferencia)
      : [];

  const treinosRegistradosSemana = registrosSemana.filter(
    (item) => item.tipo !== "cardio",
  );
  const conclusoesRegistradas = treinosRegistradosSemana.length;
  const treinosConcluidosSemana = Math.min(conclusoesRegistradas, metaSemana);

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

  const dataInicioInscricao = obterDataInicioInscricao(
    usuario,
    usuarioSessao,
    dataReferencia,
  );

  const evolucaoSemanalDinamica = montado
    ? montarEvolucaoUltimasSemanas(
        usuarioId,
        dataInicioInscricao,
        dataReferencia,
      )
    : [];

  const maxSemana = Math.max(
    ...evolucaoSemanalDinamica.map((s) => s.treinos),
    1,
  );

  const ultimasSessoes = montado
    ? obterUltimosTreinosConcluidos(
        usuarioId,
        dataReferencia,
        MAX_SESSOES_RECENTES,
      )
    : [];

  const pesoExibido = montado ? formatarPesoKgs(pesoSalvo) : "Não informado";

  const indicadores = [
    {
      titulo: "Tempo de treino",
      valor: formatarDuracao(tempoSemanaMinutos),
      nota: `Semana atual (${periodoSemana})`,
    },
    {
      titulo: "Calorias queimadas",
      valor: caloriasSemanaExibidas,
      nota: "Treinos e cardio na semana",
    },
    {
      titulo: "Peso atual",
      valor: pesoExibido,
      nota: pesoSalvo !== null ? null : "Peso não informado",
    },
  ];

  return (
    <PaginaInterna
      voltar={{ href: "/area-aluno", rotulo: "Área do Aluno" }}
      titulo="Histórico e progresso"
      subtitulo="Acompanhe sua constância com base nos treinos registrados."
    >
      <p className="-mt-3 mb-6 flex items-center gap-2 text-sm font-medium text-brand">
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M5 20v-4M10 20v-8M15 20v-6M20 20V8" />
        </svg>
        Semana atual: {periodoSemana}
      </p>

      <div className="grid gap-6 sm:grid-cols-3">
        {indicadores.map((item) => (
          <Cartao key={item.titulo} titulo={item.titulo}>
            <p className="text-2xl font-semibold text-dark lg:text-3xl">
              {item.valor}
            </p>
            <p className="mt-4 text-sm text-gray-500">{item.nota}</p>
          </Cartao>
        ))}
      </div>

      <div className="mt-6">
        <Cartao titulo="Atualizar peso atual">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <p className="text-sm text-gray-600">
                {pesoSalvo !== null
                  ? `Seu peso atual registrado é ${pesoExibido}. Altere sempre que quiser atualizar seu progresso.`
                  : "Você ainda não informou seu peso. Registre abaixo para exibir na Área do Aluno."}
              </p>
              {feedbackPeso && (
                <p className="mt-2 text-sm font-medium text-brand">
                  {feedbackPeso}
                </p>
              )}
            </div>

            <form
              onSubmit={handleSalvarPeso}
              className="flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <label htmlFor="peso-atual-kg" className="sr-only">
                Peso atual em kg
              </label>
              <input
                id="peso-atual-kg"
                type="number"
                min="1"
                max="500"
                step="0.1"
                inputMode="decimal"
                placeholder="Ex.: 74.5 (kg)"
                value={inputPeso}
                onChange={(e) => {
                  setRascunhoPeso({
                    snapshotBase: snapshotPesoStorage,
                    valor: e.target.value,
                  });
                  if (feedbackPeso) setFeedbackPeso(null);
                }}
                className="w-full border border-gray-300 bg-white px-3.5 py-2.5 text-sm font-medium text-dark placeholder:text-gray-500 focus:border-brand focus:outline-none sm:w-44"
              />
              <button
                type="submit"
                disabled={salvandoPeso}
                className="shrink-0 cursor-pointer bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6d28d9] disabled:opacity-60"
              >
                {salvandoPeso
                  ? "Salvando..."
                  : pesoSalvo !== null
                    ? "Salvar novo peso"
                    : "Registrar peso"}
              </button>
            </form>
          </div>
        </Cartao>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Cartao titulo="Evolução semanal">
          <p className="text-sm text-gray-500">
            Treinos concluídos por semana (últimas 5 semanas)
          </p>
          <div className="mt-6 overflow-x-auto pb-1">
            <div
              className="flex h-48 min-w-110 items-end justify-around gap-3"
              role="img"
              aria-label={evolucaoSemanalDinamica
                .map((s) => `${s.rotulo}: ${s.treinos} treinos`)
                .join("; ")}
            >
              {evolucaoSemanalDinamica.map((semana) => (
                <div
                  key={semana.chaveDomingo}
                  className="flex min-w-21 flex-1 flex-col items-center"
                >
                  <span className="mb-2 font-semibold text-dark">
                    {semana.treinos}
                  </span>
                  <div
                    className="w-16 max-w-full rounded-sm bg-brand transition-all duration-300"
                    style={{
                      height: `${
                        semana.treinos > 0
                          ? Math.max(
                              Math.round(
                                (semana.treinos / maxSemana) *
                                  ALTURA_MAXIMA_BARRA_PX,
                              ),
                              6,
                            )
                          : 3
                      }px`,
                    }}
                  />
                  <span className="mt-3 text-center text-xs whitespace-nowrap text-gray-500 sm:text-sm">
                    {semana.rotulo}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-6 text-sm text-gray-500">
            A semana atual ainda está em andamento.
          </p>
        </Cartao>

        <Cartao titulo="Sessões registradas">
          {ultimasSessoes.length === 0 ? (
            <p className="border-b border-gray-200 py-5 text-sm text-gray-500">
              Nenhum treino concluído registrado até o momento.
            </p>
          ) : (
            <ul className="divide-y divide-gray-200 border-b border-gray-200">
              {ultimasSessoes.map((sessao) => (
                <li
                  key={sessao.id}
                  className="flex items-center justify-between gap-3 py-3.5 text-sm"
                >
                  <span className="text-gray-500">
                    Concluído em {sessao.dataConclusaoLabel} •{" "}
                    {sessao.tituloSessao}
                  </span>
                  <span className="shrink-0 font-semibold text-dark">
                    {sessao.duracaoTexto}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-sm text-gray-500">
            Semana atual: {treinosConcluidosSemana} de {metaSemana} treinos
            concluídos, {formatarDuracao(tempoSemanaMinutos)} e{" "}
            {caloriasSemanaExibidas}.
          </p>
          <div className="mt-4">
            <LinkSeta href="/area-aluno">Voltar aos meus treinos</LinkSeta>
          </div>
        </Cartao>
      </div>
    </PaginaInterna>
  );
}
