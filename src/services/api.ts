const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export interface PedidoLojaItemPayload {
    produtoId: number;
    quantidade: number;
    precoUnitario?: number;
}

export interface PedidoLojaPayload {
    usuarioId: number;
    itens: PedidoLojaItemPayload[];
    status?: 'PENDENTE' | 'CONFIRMADO' | 'ENVIADO' | 'ENTREGUE' | 'CANCELADO';
}

export async function processarCheckoutAPI(payload: PedidoLojaPayload) {
    const response = await fetch(`${API_BASE_URL}/orders`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
            errorData.message || 'Ocorreu um erro ao processar o pedido na loja virtual.'
        );
    }

    return response.json();
}

interface LoginPayload {
    identificador: string;
    senha: string;
}

interface LoginResponse {
    usuario: Record<string, unknown>;
    token?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function mensagemErroAPI(dados: unknown, status: number): string {
    if (isRecord(dados)) {
        const mensagem = dados.message ?? dados.error;
        if (typeof mensagem === 'string') return mensagem;
        if (Array.isArray(mensagem)) {
            const mensagens = mensagem.map((item) => {
                if (typeof item === 'string') return item;
                if (isRecord(item) && typeof item.message === 'string') return item.message;
                return '';
            }).filter(Boolean);
            if (mensagens.length > 0) return mensagens.join('. ');
        }
    }

    if (status === 409) return 'Este e-mail ou CPF já está cadastrado.';
    if (status === 400) return 'Dados inválidos. Verifique as informações preenchidas.';
    if (status === 401) return 'E-mail ou senha incorretos.';

    return `Não foi possível concluir a solicitação (HTTP ${status}).`;
}

export interface EnderecoPayload {
    cep: string;
    estado: string;
    cidade: string;
    bairro: string;
    rua: string;
    numero: string;
    complemento?: string;
}

export interface CadastroUsuarioPayload {
    nome: string;
    email: string;
    senha: string;
    dataNascimento: string;
    telefone: string;
    cpf?: string;
    sexo?: string;
    cargo?: 'ALUNO' | 'PROFISSIONAL' | 'ADMIN';
    endereco?: EnderecoPayload;
}

export async function cadastrarUsuarioAPI(payload: CadastroUsuarioPayload) {
    const response = await fetch(`${API_BASE_URL}/users`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
    });

    const texto = await response.text();
    let dados: unknown;

    if (texto) {
        try {
            dados = JSON.parse(texto);
        } catch {
            if (!response.ok) {
                throw new Error(mensagemErroAPI(undefined, response.status));
            }
            throw new Error('O servidor retornou uma resposta inválida.');
        }
    }

    if (!response.ok) {
        throw new Error(mensagemErroAPI(dados, response.status));
    }

    return isRecord(dados) ? dados : { ...payload };
}

async function solicitarAuthAPI(
    rota: string,
    payload: object,
): Promise<unknown> {
    const response = await fetch(`${API_BASE_URL}${rota}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
    });

    const texto = await response.text();
    let dados: unknown;

    if (texto) {
        try {
            dados = JSON.parse(texto);
        } catch {
            if (!response.ok) {
                throw new Error(mensagemErroAPI(undefined, response.status));
            }
            throw new Error('O servidor retornou uma resposta inválida.');
        }
    }

    if (!response.ok) {
        throw new Error(mensagemErroAPI(dados, response.status));
    }

    return dados;
}

export async function loginAPI(payload: LoginPayload): Promise<LoginResponse> {
    const dados = await solicitarAuthAPI('/auth/login', payload);
    if (!isRecord(dados) || !isRecord(dados.usuario)) {
        throw new Error('O servidor retornou dados de login inválidos.');
    }
    if (dados.token !== undefined && typeof dados.token !== 'string') {
        throw new Error('O servidor retornou um token de acesso inválido.');
    }

    return {
        usuario: dados.usuario,
        ...(typeof dados.token === 'string' ? { token: dados.token } : {}),
    };
}

export async function solicitarRecuperacaoSenhaAPI(email: string): Promise<void> {
    await solicitarAuthAPI('/auth/recuperar-senha', { email });
}

export async function redefinirSenhaAPI(payload: {
    token: string;
    senha: string;
}): Promise<void> {
    await solicitarAuthAPI('/auth/redefinir-senha', payload);
}

export interface UsuarioDetalhes {
    id: number;
    nome: string;
    email: string;
    telefone: string;
    cpf?: string | null;
    sexo?: string | null;
    urlFoto?: string | null;
    dataNascimento?: string;
    cargo?: string;
    planoId?: number | null;
    plano?: {
        id: number;
        nome: string;
        descricao?: string | null;
        preco: string | number;
        duracaoMeses: number;
    } | null;
    criadoEm?: string;
    atualizadoEm?: string;
    assinaturas?: {
        id: number;
        planoId: number;
        dataInicio: string;
        dataFim?: string | null;
        status: string;
        plano?: {
            id: number;
            nome: string;
            descricao?: string | null;
            preco: string | number;
            duracaoMeses: number;
        };
    }[];
    enderecos?: {
        id: number;
        cep: string;
        estado: string;
        cidade: string;
        bairro: string;
        rua: string;
        numero: string;
        complemento?: string | null;
    }[];
}

export interface PlanoDetalhes {
    id: number;
    nome: string;
    descricao?: string | null;
    preco: string | number;
    duracaoMeses: number;
    ativo: boolean;
}

export interface AssinaturaDetalhes {
    id: number;
    usuarioId: number;
    planoId: number;
    dataInicio: string;
    dataFim?: string | null;
    status: string;
    plano?: PlanoDetalhes;
}

async function solicitarAPI<T = unknown>(
    rota: string,
    opcoes: RequestInit = {}
): Promise<T> {
    const url = `${API_BASE_URL}${rota}`;
    const headers = {
        'Content-Type': 'application/json',
        ...(opcoes.headers || {}),
    };

    const response = await fetch(url, {
        ...opcoes,
        headers,
    });

    const texto = await response.text();
    let dados: unknown;

    if (texto) {
        try {
            dados = JSON.parse(texto);
        } catch {
            if (!response.ok) {
                throw new Error(mensagemErroAPI(undefined, response.status));
            }
            throw new Error('O servidor retornou uma resposta inválida.');
        }
    }

    if (!response.ok) {
        throw new Error(mensagemErroAPI(dados, response.status));
    }

    return dados as T;
}

export async function obterUsuarioAPI(id: number | string): Promise<UsuarioDetalhes> {
    return solicitarAPI<UsuarioDetalhes>(`/users/${id}`, { method: 'GET' });
}

export async function atualizarUsuarioAPI(
    id: number | string,
    dados: Record<string, unknown>
): Promise<UsuarioDetalhes> {
    return solicitarAPI<UsuarioDetalhes>(`/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(dados),
    });
}

export async function excluirUsuarioAPI(id: number | string): Promise<{ message: string }> {
    return solicitarAPI<{ message: string }>(`/users/${id}`, {
        method: 'DELETE',
    });
}

export async function obterPlanosAPI(): Promise<PlanoDetalhes[]> {
    return solicitarAPI<PlanoDetalhes[]>('/plans', { method: 'GET' });
}

export async function criarAssinaturaAPI(dados: {
    usuarioId: number;
    planoId: number;
    status?: string;
}): Promise<AssinaturaDetalhes> {
    return solicitarAPI<AssinaturaDetalhes>('/subscriptions', {
        method: 'POST',
        body: JSON.stringify(dados),
    });
}

export async function obterAssinaturasAPI(usuarioId: number | string): Promise<AssinaturaDetalhes[]> {
    return solicitarAPI<AssinaturaDetalhes[]>(`/subscriptions?usuarioId=${usuarioId}`, { method: 'GET' });
}

export async function atualizarAssinaturaAPI(
    id: number,
    dados: { planoId?: number; status?: string }
): Promise<AssinaturaDetalhes> {
    return solicitarAPI<AssinaturaDetalhes>(`/subscriptions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(dados),
    });
}

export async function cancelarAssinaturaAPI(id: number): Promise<AssinaturaDetalhes> {
    return solicitarAPI<AssinaturaDetalhes>(`/subscriptions/${id}`, {
        method: 'DELETE',
    });
}

export async function alterarPlanoUsuarioAPI(
    usuarioId: number | string,
    planoId: number
): Promise<UsuarioDetalhes> {
    return atualizarUsuarioAPI(usuarioId, { planoId });
}

export interface CadastroAlunoComPlanoPayload {
    usuario: Omit<CadastroUsuarioPayload, 'endereco'>;
    endereco: EnderecoPayload;
    planoId: number;
}

export interface CadastroAlunoComPlanoResponse {
    usuario: Record<string, unknown>;
    usuarioId: number;
    assinatura: AssinaturaDetalhes;
}

export async function cadastrarAlunoComPlanoAPI(
    payload: CadastroAlunoComPlanoPayload
): Promise<CadastroAlunoComPlanoResponse> {
    const usuarioCriado = await cadastrarUsuarioAPI({
        ...payload.usuario,
        cargo: payload.usuario.cargo ?? 'ALUNO',
        endereco: payload.endereco,
    });

    const usuarioId = Number(usuarioCriado.id);
    if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0) {
        throw new Error('Não foi possível identificar o usuário criado.');
    }

    const assinatura = await criarAssinaturaAPI({
        usuarioId,
        planoId: payload.planoId,
        status: 'PENDENTE',
    });

    return {
        usuario: usuarioCriado,
        usuarioId,
        assinatura,
    };
}

export interface ServicoProfissionalAPI {
    profissionalId: number;
    servicoId: number;
    servico: {
        id: number;
        nome: string;
        descricao?: string | null;
        ativo: boolean;
    };
}

export interface ProfissionalAPI {
    id: number;
    usuarioId: number;
    especializacao: string;
    biografia?: string | null;
    urlFoto?: string | null;
    ativo: boolean;
    mediaNotas?: number;
    totalAvaliacoes?: number;
    criadoEm?: string;
    atualizadoEm?: string;
    usuario?: {
        id: number;
        nome: string;
        email: string;
    };
    servicos?: ServicoProfissionalAPI[];
}

export type ObjetivoId =
    | 'musculo'
    | 'emagrecer'
    | 'condicionamento'
    | 'lesao'
    | 'alimentacao';

export interface PerfilProfissional {
    cargo: string;
    artigo: 'a' | 'o';
    resumo: string;
    sobre: string;
    especialidades: string[];
    formacao: string[];
    local: string;
    online: boolean;
    horario: string;
}

export interface Profissional {
    id: string;
    nome: string;
    descricao: string;
    especialidades: string[];
    objetivos: ObjetivoId[];
    foto: string;
    fotoPosicao?: string;
    mediaNotas: number;
    totalAvaliacoes: number;
    perfil: PerfilProfissional;
}

export const OBJETIVOS_PROFISSIONAIS: { id: ObjetivoId; rotulo: string[] }[] = [
    { id: 'musculo', rotulo: ['Ganhar massa', 'muscular'] },
    { id: 'emagrecer', rotulo: ['Emagrecer'] },
    { id: 'condicionamento', rotulo: ['Melhorar o', 'condicionamento'] },
    { id: 'lesao', rotulo: ['Recuperar de lesão'] },
    { id: 'alimentacao', rotulo: ['Melhorar minha', 'alimentação'] },
];

function inferirObjetivosProfissional(texto: string): ObjetivoId[] {
    const t = texto.toLowerCase();
    const encontrados: ObjetivoId[] = [];

    if (t.includes('hipertrofia') || t.includes('força') || t.includes('muscul') || t.includes('personal')) {
        encontrados.push('musculo');
    }
    if (t.includes('emagrec') || t.includes('gordura') || t.includes('peso')) {
        encontrados.push('emagrecer');
    }
    if (t.includes('condicion') || t.includes('funcional') || t.includes('resist') || t.includes('mobilidade')) {
        encontrados.push('condicionamento');
    }
    if (t.includes('reabilit') || t.includes('les') || t.includes('dor') || t.includes('fisioter')) {
        encontrados.push('lesao');
    }
    if (t.includes('nutri') || t.includes('aliment') || t.includes('saúde')) {
        encontrados.push('alimentacao');
    }

    return encontrados.length > 0 ? encontrados : ['condicionamento'];
}

export function mapearProfissionalAPI(item: ProfissionalAPI): Profissional {
    const nome = item.usuario?.nome?.trim() || 'Profissional RiseFit';
    const especializacao = item.especializacao?.trim() || 'Especialista RiseFit';
    const cargo = especializacao.split(/[•(]/)[0].trim() || especializacao;

    const servicosNomes = (item.servicos ?? [])
        .filter((s) => s.servico && s.servico.ativo !== false)
        .map((s) => s.servico.nome.trim())
        .filter(Boolean);

    const especialidades =
        servicosNomes.length > 0 ? servicosNomes : [cargo];

    const foto = item.urlFoto?.trim() || '';
    const fotoPosicao = foto.includes('prof-mariana')
        ? '50% 26%'
        : foto.includes('prof-rafael')
            ? '50% 0%'
            : '50% 50%';

    const primeiroNome = nome.split(/\s+/)[0]?.toLowerCase() ?? '';
    const artigo: 'a' | 'o' = primeiroNome.endsWith('a') ? 'a' : 'o';
    const biografia =
        item.biografia?.trim() ||
        'Especialista RiseFit com foco em acompanhamento próximo, evolução consistente e saúde.';

    return {
        id: String(item.id),
        nome,
        descricao: biografia,
        especialidades,
        objetivos: inferirObjetivosProfissional(`${especializacao} ${especialidades.join(' ')}`),
        foto,
        fotoPosicao,
        mediaNotas: typeof item.mediaNotas === 'number' ? item.mediaNotas : 0,
        totalAvaliacoes: typeof item.totalAvaliacoes === 'number' ? item.totalAvaliacoes : 0,
        perfil: {
            cargo,
            artigo,
            resumo: especialidades.slice(0, 2).join(' e ') || cargo,
            sobre: biografia,
            especialidades,
            formacao: [especializacao],
            local: 'Atendimento em Caraguatatuba – SP',
            online: true,
            horario: 'Segunda a sexta • 7h às 20h',
        },
    };
}

function extrairListaProfissionais(dados: unknown): ProfissionalAPI[] {
    if (Array.isArray(dados)) return dados as ProfissionalAPI[];
    if (isRecord(dados) && Array.isArray(dados.data)) {
        return dados.data as ProfissionalAPI[];
    }
    return [];
}

function extrairProfissional(dados: unknown): ProfissionalAPI | null {
    if (!isRecord(dados)) return null;
    if (isRecord(dados.data)) return dados.data as unknown as ProfissionalAPI;
    if (dados.id !== undefined) return dados as unknown as ProfissionalAPI;
    return null;
}

export async function obterProfissionaisAPI(
    incluirInativos = false
): Promise<ProfissionalAPI[]> {
    const query = incluirInativos ? '?incluirInativos=true' : '';
    const dados = await solicitarAPI<unknown>(`/professionals${query}`, {
        method: 'GET',
        cache: 'no-store',
    });

    const lista = extrairListaProfissionais(dados);

    return Promise.all(
        lista.map(async (prof) => {
            try {
                const resumo = await obterAvaliacoesProfissionalAPI(prof.id);
                return {
                    ...prof,
                    mediaNotas: resumo.mediaNotas,
                    totalAvaliacoes: resumo.totalAvaliacoes,
                };
            } catch {
                return prof;
            }
        })
    );
}

export interface CriarProfissionalPayload {
    nome: string;
    email: string;
    telefone?: string;
    especializacao: string;
    biografia?: string;
    urlFoto?: string;
    servicos?: string[];
    ativo?: boolean;
}

export interface AtualizarProfissionalPayload {
    nome?: string;
    email?: string;
    especializacao?: string;
    biografia?: string | null;
    urlFoto?: string | null;
    servicos?: string[];
    ativo?: boolean;
}

export async function criarProfissionalAPI(
    payload: CriarProfissionalPayload
): Promise<ProfissionalAPI> {
    return solicitarAPI<ProfissionalAPI>('/professionals', {
        method: 'POST',
        body: JSON.stringify(payload),
    });
}

export async function atualizarProfissionalAPI(
    id: number,
    payload: AtualizarProfissionalPayload
): Promise<ProfissionalAPI> {
    return solicitarAPI<ProfissionalAPI>(`/professionals/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
}

export async function excluirProfissionalAPI(
    id: number
): Promise<ProfissionalAPI> {
    return solicitarAPI<ProfissionalAPI>(`/professionals/${id}`, {
        method: 'DELETE',
    });
}

export async function obterProfissionalPorIdAPI(
    id: number | string
): Promise<ProfissionalAPI | null> {
    const idNumerico = Number(id);
    if (!Number.isSafeInteger(idNumerico) || idNumerico <= 0) {
        return null;
    }

    const response = await fetch(`${API_BASE_URL}/professionals/${idNumerico}`, {
        method: 'GET',
        cache: 'no-store',
    });

    if (response.status === 404 || response.status === 400) {
        return null;
    }

    if (!response.ok) {
        throw new Error(`Não foi possível carregar o profissional (HTTP ${response.status}).`);
    }

    const dados: unknown = await response.json().catch(() => null);
    return extrairProfissional(dados);
}

// ---------- Avaliações e Comentários (Profissionais e Produtos) ----------

export interface ComentarioAvaliacaoAPI {
    id: number;
    avaliacaoId: number;
    usuarioId: number;
    conteudo: string;
    criadoEm: string;
    atualizadoEm: string;
}

export interface AvaliacaoAPI {
    id: number;
    usuarioId: number;
    profissionalId?: number | null;
    produtoId?: number | null;
    nota: number;
    criadoEm: string;
    atualizadoEm: string;
    usuario?: {
        id: number;
        nome: string;
    };
    comentarios?: ComentarioAvaliacaoAPI[];
}

export interface ResumoAvaliacoesAPI {
    mediaNotas: number;
    totalAvaliacoes: number;
    avaliacoes: AvaliacaoAPI[];
}

export interface CriarAvaliacaoPayload {
    usuarioId: number;
    profissionalId?: number;
    produtoId?: number;
    nota: number;
    comentario?: string;
}

export interface CriarAvaliacaoResponse {
    avaliacao: AvaliacaoAPI;
    mediaNotas: number;
    totalAvaliacoes: number;
}

export async function obterAvaliacoesProfissionalAPI(
    profissionalId: number | string
): Promise<ResumoAvaliacoesAPI> {
    const idNumerico = Number(profissionalId);
    if (!Number.isSafeInteger(idNumerico) || idNumerico <= 0) {
        return { mediaNotas: 0, totalAvaliacoes: 0, avaliacoes: [] };
    }

    return solicitarAPI<ResumoAvaliacoesAPI>(
        `/reviews?profissionalId=${idNumerico}`,
        {
            method: 'GET',
            cache: 'no-store',
        }
    );
}

export async function obterAvaliacoesProdutoAPI(
    produtoId: number | string
): Promise<ResumoAvaliacoesAPI> {
    const idNumerico = Number(produtoId);
    if (!Number.isSafeInteger(idNumerico) || idNumerico <= 0) {
        return { mediaNotas: 0, totalAvaliacoes: 0, avaliacoes: [] };
    }

    return solicitarAPI<ResumoAvaliacoesAPI>(
        `/reviews?produtoId=${idNumerico}`,
        {
            method: 'GET',
            cache: 'no-store',
        }
    );
}

export async function enviarAvaliacaoAPI(
    payload: CriarAvaliacaoPayload
): Promise<CriarAvaliacaoResponse> {
    return solicitarAPI<CriarAvaliacaoResponse>('/reviews', {
        method: 'POST',
        body: JSON.stringify(payload),
    });
}

export async function editarComentarioAPI(
    commentId: number,
    payload: { usuarioId: number; conteudo: string; nota?: number }
): Promise<{ atualizado: boolean; id: number }> {
    return solicitarAPI<{ atualizado: boolean; id: number }>(
        `/reviews/comments/${commentId}`,
        {
            method: 'PATCH',
            body: JSON.stringify(payload),
        }
    );
}

export async function excluirComentarioAPI(
    commentId: number,
    usuarioId: number
): Promise<{ removido: boolean; id: number }> {
    return solicitarAPI<{ removido: boolean; id: number }>(
        `/reviews/comments/${commentId}?usuarioId=${usuarioId}`,
        {
            method: 'DELETE',
        }
    );
}

export interface AvaliacaoResumoItem {
    nota: number;
}

export function calcularEstatisticasAvaliacao(
    avaliacoes: AvaliacaoResumoItem[],
    fallbackMedia = 0,
    fallbackTotal = 0,
): {
    totalAvaliacoes: number;
    mediaNotas: number;
    mediaFormatada: string;
    rotuloTotal: string;
} {
    const temLista = Array.isArray(avaliacoes) && avaliacoes.length > 0;

    const totalAvaliacoes = temLista
        ? avaliacoes.length
        : Math.max(0, fallbackTotal);

    const somaNotas = temLista
        ? avaliacoes.reduce((acc, item) => acc + Number(item.nota || 0), 0)
        : 0;

    const mediaNotas =
        totalAvaliacoes > 0
            ? temLista
                ? somaNotas / totalAvaliacoes
                : Math.max(0, fallbackMedia)
            : 0;

    const mediaFormatada = mediaNotas.toFixed(1).replace(".", ",");
    const rotuloTotal =
        totalAvaliacoes === 1 ? "1 avaliação" : `${totalAvaliacoes} avaliações`;

    return {
        totalAvaliacoes,
        mediaNotas,
        mediaFormatada,
        rotuloTotal,
    };
}

export interface CriarPlanoPayload {
    nome: string;
    descricao?: string;
    preco: number;
    duracaoMeses: number;
}

export interface AtualizarPlanoPayload {
    nome?: string;
    descricao?: string | null;
    preco?: number;
    duracaoMeses?: number;
    ativo?: boolean;
}

export async function criarPlanoAPI(
    payload: CriarPlanoPayload
): Promise<PlanoDetalhes> {
    return solicitarAPI<PlanoDetalhes>('/plans', {
        method: 'POST',
        body: JSON.stringify(payload),
    });
}

export async function atualizarPlanoAPI(
    id: number,
    payload: AtualizarPlanoPayload
): Promise<PlanoDetalhes> {
    return solicitarAPI<PlanoDetalhes>(`/plans/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
}

export async function excluirPlanoAPI(id: number): Promise<PlanoDetalhes> {
    return solicitarAPI<PlanoDetalhes>(`/plans/${id}`, {
        method: 'DELETE',
    });
}

export type NivelExercicio = 'INICIANTE' | 'INTERMEDIARIO' | 'AVANCADO';

export interface ExercicioAPI {
    id: number;
    nome: string;
    grupoMuscular: string;
    descricao?: string | null;
    passoAPasso: string;
    errosComuns?: string | null;
    nivel: NivelExercicio;
    urlVideo?: string | null;
    ativo: boolean;
    criadoEm?: string;
    atualizadoEm?: string;
}

export interface CriarExercicioPayload {
    nome: string;
    grupoMuscular: string;
    descricao?: string;
    passoAPasso: string;
    errosComuns?: string;
    nivel?: NivelExercicio;
    urlVideo?: string;
    ativo?: boolean;
}

export interface AtualizarExercicioPayload {
    nome?: string;
    grupoMuscular?: string;
    descricao?: string | null;
    passoAPasso?: string;
    errosComuns?: string | null;
    nivel?: NivelExercicio;
    urlVideo?: string | null;
    ativo?: boolean;
}

export interface ItemPlanoTreinoPayload {
    exercicioId: number;
    dia?: number;
    tituloDia?: string | null;
    ordem?: number;
    series: number;
    repeticoes: string;
    carga?: string;
    descansoSeg?: number;
    observacoes?: string;
}

export interface CriarPlanoTreinoPayload {
    usuarioId: number;
    nome: string;
    descricao?: string;
    ativo?: boolean;
    exercicios: ItemPlanoTreinoPayload[];
}

export interface PlanoTreinoExercicioAPI {
    id: number;
    planoTreinoId: number;
    exercicioId: number;
    dia?: number;
    tituloDia?: string | null;
    ordem: number;
    series: number;
    repeticoes: string;
    carga?: string | null;
    descansoSeg?: number | null;
    observacoes?: string | null;
    exercicio?: ExercicioAPI;
}

export interface DivisaoPlanoTreinoAPI {
    dia: number;
    letra: string;
    codigo: string;
    titulo: string;
    exercicios: PlanoTreinoExercicioAPI[];
}

export interface PlanoTreinoAPI {
    id: number;
    usuarioId: number;
    nome: string;
    descricao?: string | null;
    ativo: boolean;
    criadoEm?: string;
    atualizadoEm?: string;
    usuario?: {
        id: number;
        nome: string;
        email: string;
    };
    exercicios?: PlanoTreinoExercicioAPI[];
    divisoes?: DivisaoPlanoTreinoAPI[];
}

export interface UsuarioResumoAPI {
    id: number;
    nome: string;
    email: string;
    cargo?: string;
}

function extrairLista<T>(dados: unknown): T[] {
    if (Array.isArray(dados)) return dados as T[];
    if (isRecord(dados) && Array.isArray(dados.data)) return dados.data as T[];
    return [];
}

export async function obterExerciciosAPI(): Promise<ExercicioAPI[]> {
    const dados = await solicitarAPI<unknown>('/exercises', {
        method: 'GET',
        cache: 'no-store',
    });
    return extrairLista<ExercicioAPI>(dados);
}

export async function criarExercicioAPI(
    payload: CriarExercicioPayload
): Promise<ExercicioAPI> {
    return solicitarAPI<ExercicioAPI>('/exercises', {
        method: 'POST',
        body: JSON.stringify(payload),
    });
}

export async function atualizarExercicioAPI(
    id: number,
    payload: AtualizarExercicioPayload
): Promise<ExercicioAPI> {
    return solicitarAPI<ExercicioAPI>(`/exercises/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
}

export async function excluirExercicioAPI(id: number): Promise<unknown> {
    return solicitarAPI<unknown>(`/exercises/${id}`, {
        method: 'DELETE',
    });
}

export async function obterUsuariosAPI(): Promise<UsuarioResumoAPI[]> {
    const dados = await solicitarAPI<unknown>('/users', {
        method: 'GET',
        cache: 'no-store',
    });
    return extrairLista<UsuarioResumoAPI>(dados);
}

export async function obterPlanosTreinoAPI(
    usuarioId?: number
): Promise<PlanoTreinoAPI[]> {
    const query = usuarioId ? `?usuarioId=${usuarioId}` : '';
    const dados = await solicitarAPI<unknown>(`/workout-plans${query}`, {
        method: 'GET',
        cache: 'no-store',
    });
    return extrairLista<PlanoTreinoAPI>(dados);
}

export async function criarPlanoTreinoAPI(
    payload: CriarPlanoTreinoPayload
): Promise<PlanoTreinoAPI> {
    return solicitarAPI<PlanoTreinoAPI>('/workout-plans', {
        method: 'POST',
        body: JSON.stringify(payload),
    });
}

export async function excluirPlanoTreinoAPI(id: number): Promise<unknown> {
    return solicitarAPI<unknown>(`/workout-plans/${id}`, {
        method: 'DELETE',
    });
}

export interface RegistroProgressoAPI {
    id: string;
    concluidoEm: string;
    duracaoSeg: number;
    caloriasKcal: number;
    tipo: 'treino' | 'cardio';
    dia?: number;
    codigoTreino?: string;
    planoId?: number;
    chaveSemana: string;
}

export interface ProgressoAlunoAPI {
    pesoKg: number | null;
    pesoAtualizadoEm: string | null;
    registros: RegistroProgressoAPI[];
}

export async function obterProgressoAlunoAPI(
    usuarioId: number | string,
): Promise<ProgressoAlunoAPI> {
    return solicitarAPI<ProgressoAlunoAPI>(`/users/${usuarioId}/progress`, {
        method: 'GET',
        cache: 'no-store',
    });
}

export async function registrarConclusaoProgressoAPI(
    usuarioId: number | string,
    payload: {
        planoId?: number;
        dia?: number;
        codigoTreino?: string;
        tipo?: 'treino' | 'cardio';
        duracaoSeg?: number;
        caloriasKcal?: number;
    },
): Promise<RegistroProgressoAPI> {
    return solicitarAPI<RegistroProgressoAPI>(
        `/users/${usuarioId}/progress/completions`,
        {
            method: 'POST',
            body: JSON.stringify(payload),
        },
    );
}

export async function atualizarPesoProgressoAPI(
    usuarioId: number | string,
    pesoKg: number,
): Promise<{ pesoKg: number | null; pesoAtualizadoEm: string | null }> {
    return solicitarAPI<{ pesoKg: number | null; pesoAtualizadoEm: string | null }>(
        `/users/${usuarioId}/progress/weight`,
        {
            method: 'PUT',
            body: JSON.stringify({ pesoKg }),
        },
    );
}


export type CategoriaProdutoAPI =
    | 'ROUPAS'
    | 'SUPLEMENTOS'
    | 'ACESSORIOS'
    | 'CALCADOS'
    | 'BOLSAS_E_MOCHILAS';

export interface ProdutoAPI {
    id: number;
    nome: string;
    descricao?: string | null;
    categoria?: CategoriaProdutoAPI | string | null;
    preco: string | number;
    estoque: number;
    urlImagem?: string | null;
    ativo: boolean;
    criadoEm?: string;
    atualizadoEm?: string;
}

export async function obterProdutosAPI(
    incluirInativos = false,
): Promise<ProdutoAPI[]> {
    const query = incluirInativos ? '?incluirInativos=true' : '';
    const dados = await solicitarAPI<unknown>(`/products${query}`, {
        method: 'GET',
        cache: 'no-store',
    });
    return extrairLista<ProdutoAPI>(dados);
}

export interface CriarProdutoPayload {
    nome: string;
    descricao?: string;
    categoria?: CategoriaProdutoAPI | string;
    preco: number;
    estoque: number;
    urlImagem?: string;
    arquivoImagem?: File | null;
    ativo?: boolean;
}

export interface AtualizarProdutoPayload {
    nome?: string;
    descricao?: string | null;
    categoria?: CategoriaProdutoAPI | string | null;
    preco?: number;
    estoque?: number;
    urlImagem?: string | null;
    arquivoImagem?: File | null;
    ativo?: boolean;
}

function montarFormDataProduto(
    dados: Record<string, string | number | boolean | null | undefined>,
    arquivo?: File | null,
): FormData {
    const formData = new FormData();
    for (const [chave, valor] of Object.entries(dados)) {
        if (valor !== undefined && valor !== null) {
            formData.append(chave, String(valor));
        }
    }
    if (arquivo) {
        formData.append('imagem', arquivo);
    }
    return formData;
}

async function enviarFormDataAPI<T>(
    rota: string,
    method: 'POST' | 'PATCH',
    formData: FormData,
): Promise<T> {
    const response = await fetch(`${API_BASE_URL}${rota}`, {
        method,
        body: formData,
    });

    const texto = await response.text();
    let dados: unknown;

    if (texto) {
        try {
            dados = JSON.parse(texto);
        } catch {
            if (!response.ok) {
                throw new Error(mensagemErroAPI(undefined, response.status));
            }
            throw new Error('O servidor retornou uma resposta inválida.');
        }
    }

    if (!response.ok) {
        throw new Error(mensagemErroAPI(dados, response.status));
    }

    return dados as T;
}

export async function criarProdutoAPI(
    payload: CriarProdutoPayload,
): Promise<ProdutoAPI> {
    if (payload.arquivoImagem) {
        const formData = montarFormDataProduto(
            {
                nome: payload.nome,
                descricao: payload.descricao,
                categoria: payload.categoria,
                preco: payload.preco,
                estoque: payload.estoque,
                ativo: payload.ativo,
            },
            payload.arquivoImagem,
        );
        return enviarFormDataAPI<ProdutoAPI>('/products', 'POST', formData);
    }

    return solicitarAPI<ProdutoAPI>('/products', {
        method: 'POST',
        body: JSON.stringify({
            nome: payload.nome,
            descricao: payload.descricao,
            categoria: payload.categoria,
            preco: payload.preco,
            estoque: payload.estoque,
            urlImagem: payload.urlImagem,
            ativo: payload.ativo,
        }),
    });
}

export async function atualizarProdutoAPI(
    id: number,
    payload: AtualizarProdutoPayload,
): Promise<ProdutoAPI> {
    if (payload.arquivoImagem) {
        const formData = montarFormDataProduto(
            {
                nome: payload.nome,
                descricao: payload.descricao,
                categoria: payload.categoria,
                preco: payload.preco,
                estoque: payload.estoque,
                urlImagem: payload.urlImagem,
                ativo: payload.ativo,
            },
            payload.arquivoImagem,
        );
        return enviarFormDataAPI<ProdutoAPI>(`/products/${id}`, 'PATCH', formData);
    }

    return solicitarAPI<ProdutoAPI>(`/products/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
            nome: payload.nome,
            descricao: payload.descricao,
            categoria: payload.categoria,
            preco: payload.preco,
            estoque: payload.estoque,
            urlImagem: payload.urlImagem,
            ativo: payload.ativo,
        }),
    });
}

export async function excluirProdutoAPI(id: number): Promise<ProdutoAPI> {
    return solicitarAPI<ProdutoAPI>(`/products/${id}`, {
        method: 'DELETE',
    });
}