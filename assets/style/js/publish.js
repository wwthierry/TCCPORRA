// assets/style/js/publish.js (COM STATUS, APROVAÇÃO, REJEIÇÃO, DESTAQUE E FILTRO)

import {
    auth,
    db,
    collection,
    addDoc,
    serverTimestamp,
    query,
    orderBy,
    onSnapshot,
    doc,
    getDoc,
    updateDoc,
    arrayUnion,
    arrayRemove,
    deleteDoc,         
    onAuthStateChanged, 
    where, // <--- NOVO: Importado para fazer a query de aprovação
} from './firebaseauth.js';


// --- CONSTANTE DO ADMIN (deve ser a mesma do login) ---
const ADMIN_FIREBASE_EMAIL = 'etecDarcy@email.com'; 
let currentUser = undefined; 


// --- Elementos do DOM ---
const newPostForm = document.getElementById('newPostForm');
const postMessageDiv = document.getElementById('postMessage');
const imageFile = document.getElementById('imageFile');
const postCaption = document.getElementById('postCaption');
const galleryDiv = document.getElementById('gallery');


// --- Funções de Feedback e Utilidade ---

function showPostMessage(message, color) {
    const messageDiv = document.getElementById('postMessage');
    messageDiv.style.display = 'block';
    messageDiv.textContent = message;
    // Ajustado para cores mais acessíveis
    const bgColor = color === 'green' ? '#d4edda' : color === 'red' ? '#f8d7da' : '#fff3cd';
    const textColor = color === 'red' ? '#721c24' : '#155724';

    messageDiv.style.backgroundColor = bgColor;
    messageDiv.style.color = textColor;
    messageDiv.style.opacity = 1;

    setTimeout(() => {
        messageDiv.style.opacity = 0;
        setTimeout(() => { messageDiv.style.display = 'none'; }, 500);
    }, 5000);
}

function convertImageToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });
}

/**
* Busca o nome (firstName) e a URL da foto de perfil (profilePhotoURL) do usuário.
*/
async function getUserData(userId) {
    if (currentUser && currentUser.email && currentUser.email.toLowerCase() === ADMIN_FIREBASE_EMAIL.toLowerCase() && userId === currentUser.uid) {
         return { name: 'Administrador', photoURL: null };
    }
    
    try {
        const userDocRef = doc(db, "users", userId);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists()) {
            const data = userDocSnap.data();
            return {
                name: data.firstName || 'Usuário',
                photoURL: data.profilePhotoURL || null
            };
        } else {
            return { name: 'Usuário Removido', photoURL: null };
        }
    } catch (error) {
        console.error("Erro ao buscar dados do usuário:", error);
        return { name: 'Erro', photoURL: null };
    }
}


// --- NOVA FUNÇÃO: ATUALIZA STATUS DO POST (Aprovar/Rejeitar) ---

async function updatePostStatus(postId, newStatus) {
    if (!currentUser || currentUser.email.toLowerCase() !== ADMIN_FIREBASE_EMAIL.toLowerCase()) {
        showPostMessage('❌ Apenas o Administrador pode alterar o status.', 'red');
        return;
    }
    
    const postRef = doc(db, "posts", postId);
    try {
        await updateDoc(postRef, { status: newStatus });
        
        const statusText = newStatus === 'approved' ? 'aprovada' : 'rejeitada';
        showPostMessage(`✅ Postagem ${statusText} com sucesso!`, 'green');
    } catch (error) {
        console.error("Erro ao atualizar status:", error);
        showPostMessage(`❌ Erro ao atualizar status: ${error.message}`, 'red');
    }
}


// --- FUNÇÃO DE EXCLUSÃO DE POST ---
async function deletePost(postId) {
    if (!currentUser || currentUser.email.toLowerCase() !== ADMIN_FIREBASE_EMAIL.toLowerCase()) {
        showPostMessage('❌ Apenas o Administrador pode excluir posts.', 'red');
        return;
    }

    if (!confirm('Tem certeza que deseja excluir esta publicação? Esta ação é irreversível.')) {
        return;
    }

    const postRef = doc(db, "posts", postId);

    try {
        await deleteDoc(postRef);
        showPostMessage('✅ Publicação excluída com sucesso pelo Administrador!', 'green');
    } catch (error) {
        console.error("Erro ao excluir o post:", error);
        showPostMessage('❌ Erro ao excluir o post. Tente novamente.', 'red');
    }
}


// --- FUNÇÃO DE CURTIDAS (Bloqueada se não estiver aprovado) ---

async function toggleLike(postId) {
    if (!currentUser) {
        showPostMessage('❌ Você precisa estar logado para curtir um post!', 'red');
        return;
    }

    const userId = currentUser.uid;
    const postRef = doc(db, "posts", postId);

    try {
        const postSnap = await getDoc(postRef);
        if (!postSnap.exists()) return;

        // Verifica o status antes de permitir curtir
        if (postSnap.data().status !== 'approved') {
             showPostMessage('❌ Esta postagem ainda não foi aprovada para interação.', 'red');
             return;
        }

        const currentLikes = postSnap.data().likes || [];
        const isCurrentlyLiked = currentLikes.includes(userId);

        if (isCurrentlyLiked) {
            await updateDoc(postRef, { likes: arrayRemove(userId) });
        } else {
            await updateDoc(postRef, { likes: arrayUnion(userId) });
        }
    } catch (error) {
        console.error("Erro ao alternar o like:", error);
        showPostMessage('❌ Erro ao curtir/descurtir o post.', 'red');
    }
}


// --- FUNÇÃO DE CRIAÇÃO DO ELEMENTO POST (Inclui Botões de Aprovação e Destaque) ---

function createPostElement(post, userData, postId) {
    const postDiv = document.createElement('div');
    postDiv.className = 'post-item';
    postDiv.setAttribute('data-post-id', postId); 

    const userId = currentUser ? currentUser.uid : null;
    const isAdmin = currentUser && currentUser.email.toLowerCase() === ADMIN_FIREBASE_EMAIL.toLowerCase();

    // 🎯 NOVO: Lógica para adicionar classes de destaque ao post-item INTEIRO (CSS)
    if (isAdmin) {
        if (post.status === 'pending') {
            postDiv.className += ' admin-pending-highlight';
        } else if (post.status === 'rejected') {
            postDiv.className += ' admin-rejected-highlight';
        }
    }
    // FIM DA LÓGICA DE CLASSE DE DESTAQUE

    // LÓGICA DE LIKES
    const likesArray = post.likes || [];
    const isApproved = post.status === 'approved'; 
    const isLiked = isApproved && userId && likesArray.includes(userId);
    const likeCount = likesArray.length;

    // Se não estiver aprovado, a estrela fica desabilitada
    const likeIconClass = isLiked ? 'fa-solid fa-star liked' : 'fa-regular fa-star';
    const likeButtonHtml = isApproved ? `<i class="${likeIconClass} like-button"></i>` : `<i class="fa-regular fa-star disabled-star" title="Aguardando Aprovação"></i>`;


    const date = post.timestamp ? new Date(post.timestamp.seconds * 1000).toLocaleDateString("pt-BR") : 'Carregando...';

    // Conteúdo do avatar
    const avatarContent = userData.photoURL
        ? `<img src="${userData.photoURL}" alt="Foto de Perfil">`
        : `<div style="background-color: #ffc0cb; border-radius: 50%; width: 40px; height: 40px; display: flex; justify-content: center; align-items: center; color: white; font-size: 1.2em;">${userData.name.charAt(0).toUpperCase()}</div>`;
        
    // --- LÓGICA DE APROVAÇÃO ---
    let approvalSectionHTML = '';

    if (post.status === 'pending') {
        if (isAdmin) {
            // ADM vê os botões de ação
            approvalSectionHTML = `
                <div class="approval-controls pending-bg">
                    <span class="status-badge">PENDENTE</span>
                    <div>
                        <button class="approve-button"><i class="fas fa-check"></i> Aprovar</button>
                        <button class="reject-button"><i class="fas fa-times"></i> Rejeitar</button>
                    </div>
                </div>
            `;
        } else if (post.userId === userId) {
             // Usuário que postou vê que está pendente (opcional: para feedback próprio)
             approvalSectionHTML = `<div class="approval-controls pending-bg"><span class="status-message">Seu post aguarda aprovação.</span></div>`;
        }
    } else if (post.status === 'rejected') {
         if (isAdmin) {
             // ADM pode re-aprovar
             approvalSectionHTML = `<div class="approval-controls rejected-bg"><span class="status-badge">REJEITADO</span> <button class="approve-button small-btn">Aprovar</button></div>`;
         } else if (post.userId === userId) {
             // Usuário que postou vê que foi rejeitado
             approvalSectionHTML = `<div class="approval-controls rejected-bg"><span class="status-message">Seu post foi rejeitado.</span></div>`;
         }
    } 

    // HTML para o botão de exclusão
    const deleteButtonHTML = isAdmin 
        ? `<button class="delete-button" title="Excluir Permanentemente"><i class="fas fa-trash-alt"></i> Excluir</button>`
        : ''; 

    // Estrutura do card
    postDiv.innerHTML = `
    <div>
         <div class="post-header">
            <div class="profile-avatar">${avatarContent}</div>
            <p>${userData.name}</p>
        </div>
        <img src="${post.imageURL}" alt="${post.caption}">
        <div class="post-body">
            
             <div class="like-area" style="margin-top: 5px; margin-bottom: 5px; display: flex; justify-content: space-between; align-items: center;">
                
                <span class="like-container" style="display: flex; align-items: center;">
                    ${likeButtonHtml} 
                    <span class="like-count">${likeCount}</span>
                    ${deleteButtonHTML} 
                </span>
                
                <a href="doar.html?postId=${postId}" class="help-button">Ajudar</a> 
                
            </div>
                <div class="new-caption-container" style="margin-top: 5px;">
                ${approvalSectionHTML}
                <p class="post-caption" style="margin-bottom: 5px; margin-top: 0;">${post.caption || 'SEM TÍTULO'}</p>
                <p style="font-size: 0.8em; color: #999; margin: 0;"><small>Publicado em: ${date}</small></p>
            </div>
            </div>
    </div>
    `;
    

    // Adiciona o listener de evento à estrela (botão de like)
    const likeButton = postDiv.querySelector('.like-button');
    if (likeButton && isApproved) { // Só anexa se o post estiver aprovado
        likeButton.addEventListener('click', () => toggleLike(postId));
    }
    
    // Adiciona o listener de evento ao botão de exclusão e aprovação/rejeição
    if (isAdmin) {
        const deleteBtn = postDiv.querySelector('.delete-button');
        if (deleteBtn) {
            deleteBtn.addEventListener('click', () => deletePost(postId)); 
        }
        
        const approveBtn = postDiv.querySelector('.approve-button');
        const rejectBtn = postDiv.querySelector('.reject-button');

        if (approveBtn) {
            // Adiciona o listener para Aprovar, seja de um 'pending' ou de um 'rejected'
            approveBtn.addEventListener('click', () => updatePostStatus(postId, 'approved'));
        }
        
        // O botão de rejeitar só aparece se o status for pending
        if (rejectBtn) {
            rejectBtn.addEventListener('click', () => updatePostStatus(postId, 'rejected'));
        }
    }

    return postDiv;
}


// --- FUNÇÃO DE SUBMISSÃO (Incluindo status: 'pending') ---

async function handlePostSubmission(e) {
    e.preventDefault();

    const file = imageFile.files[0];
    const caption = postCaption.value.trim();
    
    if (!currentUser) { 
        showPostMessage('❌ Você precisa estar logado para publicar!', 'red');
        return;
    }

    if (!file) {
        showPostMessage('❌ Por favor, selecione uma imagem para publicar.', 'red');
        return;
    }
    
    showPostMessage('⏳ Convertendo e enviando para o Firestore...', 'yellow');
    newPostForm.querySelector('button').disabled = true;

    try {
        const base64ImageURL = await convertImageToBase64(file);

        const postData = {
            userId: currentUser.uid,
            caption: caption,
            imageURL: base64ImageURL,
            timestamp: serverTimestamp(),
            likes: [],
            status: 'pending', // <--- NOVO: Todo post começa como pendente
        };

        await addDoc(collection(db, "posts"), postData);

        showPostMessage('✅ Publicação enviada para aprovação!', 'green');
        newPostForm.reset();

    } catch (error) {
        console.error('Erro na publicação:', error);
        showPostMessage(`❌ Erro ao publicar: ${error.message}`, 'red');
    } finally {
        newPostForm.querySelector('button').disabled = false;
    }
}


// --- FUNÇÃO DE CARREGAMENTO (Filtro por status) ---

async function loadPosts() {
    if (!galleryDiv) return;

    // Se o estado de login ainda não foi determinado (currentUser === undefined), interrompe
    if (currentUser === undefined) { 
         return;
    }

    const isAdmin = currentUser && currentUser.email.toLowerCase() === ADMIN_FIREBASE_EMAIL.toLowerCase();

    // A query que determina quais posts carregar
    let postsQuery;
    
    if (isAdmin) {
        // O ADM vê todos os posts (pendentes, aprovados e rejeitados)
        postsQuery = query(collection(db, "posts"), orderBy("timestamp", "desc"));
    } else {
        // O usuário normal VÊ SOMENTE posts com status 'approved'
        postsQuery = query(
            collection(db, "posts"), 
            where("status", "==", "approved"), // Filtra por APROVADO
            orderBy("timestamp", "desc")
        );
    }
    
    onSnapshot(postsQuery, async (snapshot) => {
        galleryDiv.innerHTML = ''; 

        if (snapshot.empty) {
            galleryDiv.innerHTML = isAdmin 
                ? '<p>Nenhuma publicação encontrada (incluindo pendentes).</p>'
                : '<p>Ainda não há publicações aprovadas. Seja o primeiro a postar!</p>';
            return;
        }
        
        const userIds = snapshot.docs.map(doc => doc.data().userId);
        const uniqueUserIds = [...new Set(userIds)];
        const userDataMap = {};

        await Promise.all(uniqueUserIds.map(async (userId) => {
            userDataMap[userId] = await getUserData(userId);
        }));

        const postElements = snapshot.docs.map(doc => {
            const post = doc.data();
            const postId = doc.id; 
            const userData = userDataMap[post.userId];
            // Renderiza o elemento post apenas se for aprovado OU se o usuário for o ADM
            if (post.status === 'approved' || isAdmin) {
                 return createPostElement(post, userData, postId); 
            }
            return null;
        }).filter(element => element !== null); // Remove elementos nulos (posts não renderizados)


        postElements.forEach(element => galleryDiv.appendChild(element));

    }, (error) => {
        console.error("Erro ao carregar publicações:", error);
        galleryDiv.innerHTML = '<p>Erro ao carregar as publicações.</p>';
    });
}


// --- Inicialização: Monitora o estado de autenticação ---
onAuthStateChanged(auth, (user) => {
    currentUser = user; 
    loadPosts(); 
});


if (newPostForm) {
    newPostForm.addEventListener('submit', handlePostSubmission);
}