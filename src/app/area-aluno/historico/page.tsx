"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  obterChaveSemanaDomingo,
  obterRegistrosSemana,
  type RegistroConclusaoSemana,
} from "@/app/area-aluno/treinos/dia/[dia]/page";
import { Cartao, LinkSeta, PaginaInterna } from "@/components/PainelUI";
import { formatarDuracao, resumoSemana } from "@/data/aluno";
import { useUsuarioLogado } from "@/lib/sessao";
import { obterUsuarioAPI, type UsuarioDetalhes } from "@/services/api";

const subscribeVazio = () => () => {};
const MAX_SEMANAS_GRAFICO = 5;
const MAX_SESSOES_RECENTES = 4;
const ALTURA_MAXIMA_BARRA_PX = 110;
const PREFIXO_CHAVE_SEMANA = "risefit_conclusoes_semana_";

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
  if (usuarioId === undefined) return [];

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

  useEffect(() => {
    if (!montado) return;

    const temSessao = Boolean(usuarioId) || temSessaoStorage;
    if (!temSessao) {
      router.push("/login");
      return;
    }

    if (!usuarioId) return;

    let ativo = true;

    async function carregarUsuario() {
      try {
        const dados = await obterUsuarioAPI(usuarioId!);
        if (ativo) {
          setUsuario(dados);
        }
      } catch {
        // Mantém fallback da sessão local se a consulta falhar
      }
    }

    carregarUsuario();

    return () => {
      ativo = false;
    };
  }, [montado, usuarioId, temSessaoStorage, router]);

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
      valor: resumoSemana.peso,
      nota: "Sem dados para comparação",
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
