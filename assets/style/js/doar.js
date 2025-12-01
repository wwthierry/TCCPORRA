// postViewer.js (REVISADO para carregar a imagem do perfil)

import {
    db,
    doc,
    getDoc,
    // Importações adicionais do firebaseauth.js (se necessário)
} from './firebaseauth.js'; 

// --- CONSTANTE DO ADMIN (Para exibição correta do nome) ---
const ADMIN_FIREBASE_EMAIL = 'etecDarcy@email.com'; 

// --- Elementos do DOM ---
const postContainer = document.querySelector('.post-container');


/**
* Busca o nome do usuário pelo ID (função copiada do seu publish.js)
* ATENÇÃO: Esta função já retorna userData.photoURL
*/
async function getUserData(userId) {
    if (!userId) return { name: 'Usuário Inválido', photoURL: null };
    
    if (userId === 'algum_uid_admin') { // Ajuste conforme seu ADM
         return { name: 'Administrador', photoURL: null };
    }
    
    try {
        const userDocRef = doc(db, "users", userId);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists()) {
            const data = userDocSnap.data();
            return {
                name: data.firstName || 'Usuário',
                photoURL: data.profilePhotoURL || null // BUSCA a URL da foto
            };
        } else {
            return { name: 'Usuário Removido', photoURL: null };
        }
    } catch (error) {
        console.error("Erro ao buscar dados do usuário:", error);
        return { name: 'Erro', photoURL: null };
    }
}


/**
* Cria e injeta o HTML do post no layout de status.
*/
function createPostView(post, userData, steps) {
    
    const userInitial = userData.name ? userData.name.charAt(0).toUpperCase() : '?';

    // 🎯 NOVO: Lógica para carregar a imagem ou a inicial
    const avatarContentHTML = userData.photoURL
        ? `<img src="${userData.photoURL}" alt="Foto de Perfil">`
        : userInitial;

    // Área Esquerda (Imagem)
    const imageArea = document.createElement('div');
    imageArea.className = 'post-image-area';
    imageArea.style.position = 'relative'; 

    imageArea.innerHTML = `
        <img src="${post.imageURL}" alt="${post.caption || 'Imagem do Post'}" class="post-image">
        <span class="image-title">${post.caption || 'Sem Título'}</span>
    `;

    // Área Direita (Conteúdo)
    const contentArea = document.createElement('div');
    contentArea.className = 'post-content-area';

    // Header (Avatar e Nome) e Título
    const headerHTML = `
        <div class="post-header">
            <div class="profile-avatar">${avatarContentHTML}</div>
            <p class="username">${userData.name}</p>
        </div>
        <p class="post-caption">${post.caption}</p>
    `;

    // Status (Dados estáticos da imagem de referência)
    const statusArea = document.createElement('div');
    statusArea.className = 'status-area';

    steps.forEach(step => {
        const statusBox = document.createElement('div');
        statusBox.className = `status-box`; 
        statusBox.innerHTML = `
            <div class="status-label">${step.label}</div>
            <div class="status-value">STATUS: ${step.status}</div>
        `;
        statusArea.appendChild(statusBox);
    });

    // Monta a área de conteúdo
    contentArea.innerHTML = headerHTML;
    contentArea.appendChild(statusArea);

    // Monta o container final
    postContainer.innerHTML = ''; 
    postContainer.appendChild(imageArea);
    postContainer.appendChild(contentArea);
}


// --- FUNÇÃO PRINCIPAL DE CARREGAMENTO DO POST ---

async function loadPostById(postId) {
    if (!postId) {
        postContainer.innerHTML = '<p>Erro: Nenhum ID de post válido encontrado na URL.</p>';
        return;
    }
    
    postContainer.innerHTML = '<p>Buscando publicação no Firebase...</p>';
    
    try {
        const postRef = doc(db, "posts", postId);
        const postSnap = await getDoc(postRef);

        if (!postSnap.exists()) {
            postContainer.innerHTML = '<p>Publicação não encontrada.</p>';
            return;
        }

        const post = postSnap.data();
        const userData = await getUserData(post.userId);
        
        // Dados estáticos do Status 
        const statusSteps = [
            { label: 'ANÁLISE DA PUBLICAÇÃO', status: 'CONCLUÍDO' },
            { label: 'VERIFICAÇÃO DO PROBLEMA', status: 'CONCLUÍDO' },
            { label: 'ORÇAMENTO DO PROBLEMA', status: 'ANALISANDO' },
            { label: 'ENVIADO', status: 'ANALISANDO' },
        ];

        createPostView(post, userData, statusSteps);

    } catch (error) {
        console.error("Erro ao carregar o post:", error);
        postContainer.innerHTML = `<p>Erro ao carregar a publicação: ${error.message}</p>`;
    }
}


// --- Inicialização: LER O ID DA URL ---
document.addEventListener('DOMContentLoaded', () => {
    
    // Lê o parâmetro 'postId' da URL (ex: doar.html?postId=XYZ)
    const urlParams = new URLSearchParams(window.location.search);
    const postIdFromUrl = urlParams.get('postId'); 

    loadPostById(postIdFromUrl);
});