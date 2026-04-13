document.addEventListener('DOMContentLoaded', () => {
    // Elements
    const apiKeyInput = document.getElementById('api-key');
    const saveApiKeyBtn = document.getElementById('save-api-key');
    const productForm = document.getElementById('product-form');
    const productNameInput = document.getElementById('product-name');
    const productPriceInput = document.getElementById('product-price');
    const productImageInput = document.getElementById('product-image');
    const fileNameSpan = document.getElementById('file-name');
    const previewImg = document.getElementById('preview-img');
    const btnText = document.getElementById('btn-text');
    const loader = document.getElementById('loader');
    const productsGrid = document.getElementById('products-grid');
    const toastElem = document.getElementById('toast');
    const dropZone = document.getElementById('drop-zone');

    // State
    let products = JSON.parse(localStorage.getItem('products')) || [];

    // Initialize API Key
    const savedApiKey = localStorage.getItem('imgbb_api_key');
    if (savedApiKey) {
        apiKeyInput.value = savedApiKey;
    }

    saveApiKeyBtn.addEventListener('click', () => {
        const key = apiKeyInput.value.trim();
        if (key) {
            localStorage.setItem('imgbb_api_key', key);
            showToast('API Key saved successfully!');
        } else {
            showToast('Please enter a valid API key.', true);
        }
    });

    // Render Products
    const renderProducts = () => {
        productsGrid.innerHTML = '';
        if (products.length === 0) {
            productsGrid.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-box-open"></i>
                    <h3 style="margin-bottom: 0.5rem; font-size: 1.5rem;">No products yet</h3>
                    <p>Add a product to see it here.</p>
                </div>
            `;
            return;
        }

        products.forEach((product) => {
            const card = document.createElement('div');
            card.className = 'product-card';
            card.innerHTML = `
                <img src="${product.imageUrl}" alt="${product.name}" class="product-image" loading="lazy">
                <div class="product-info">
                    <h3 class="product-name">${product.name}</h3>
                    <div class="product-price">$${Number(product.price).toFixed(2)}</div>
                    <div class="product-actions" style="display: flex; gap: 0.5rem;">
                        <button class="danger btn-block" onclick="deleteProduct('${product.id}')">
                            <i class="fa-solid fa-trash"></i> Delete
                        </button>
                    </div>
                </div>
            `;
            productsGrid.appendChild(card);
        });
    };

    renderProducts();

    // Image Preview & Drag and Drop
    const handleFileSelect = (file) => {
        if (file && file.type.startsWith('image/')) {
            fileNameSpan.textContent = " " + file.name;
            const reader = new FileReader();
            reader.onload = (e) => {
                previewImg.src = e.target.result;
                previewImg.style.display = 'block';
            };
            reader.readAsDataURL(file);
        } else {
            showToast('Please select a valid image file.', true);
            productImageInput.value = '';
            previewImg.style.display = 'none';
            fileNameSpan.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Click or drop image';
        }
    };

    productImageInput.addEventListener('change', (e) => {
        handleFileSelect(e.target.files[0]);
    });

    // Drag and drop events
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.style.borderColor = 'var(--primary)');
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.style.borderColor = '#cbd5e1');
    });

    dropZone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        if(files.length > 0) {
            productImageInput.files = files; // Assign files to input
            handleFileSelect(files[0]);
        }
    });

    // Add Product
    productForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const apiKey = localStorage.getItem('imgbb_api_key');
        if (!apiKey) {
            showToast('Please save your ImgBB API Key first!', true);
            apiKeyInput.focus();
            return;
        }

        const name = productNameInput.value.trim();
        const price = productPriceInput.value;
        const file = productImageInput.files[0];

        if (!file) {
            showToast('Please select an image.', true);
            return;
        }

        // Loading state
        btnText.style.display = 'none';
        loader.style.display = 'block';
        
        try {
            // Upload to ImgBB
            const formData = new FormData();
            formData.append('image', file);
            
            const response = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
                method: 'POST',
                body: formData
            });

            const data = await response.json();

            if (data.success) {
                const product = {
                    id: Math.random().toString(36).substr(2, 9),
                    name,
                    price,
                    imageUrl: data.data.url,
                    deleteUrl: data.data.delete_url
                };

                products.push(product);
                localStorage.setItem('products', JSON.stringify(products));
                
                // Reset form
                productForm.reset();
                previewImg.style.display = 'none';
                fileNameSpan.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Click or drop image';
                
                renderProducts();
                showToast('Product added successfully!');
            } else {
                throw new Error(data.error.message || 'Failed to upload image');
            }
        } catch (error) {
            showToast(error.message, true);
        } finally {
            btnText.style.display = 'block';
            loader.style.display = 'none';
        }
    });

    // Delete Product (Exposed to global for inline onclick)
    window.deleteProduct = (id) => {
        const productIndex = products.findIndex(p => p.id === id);
        if (productIndex !== -1) {
            const product = products[productIndex];
            
            // Open the delete link in a new tab for the user since ImgBB has no deletion API.
            if (product.deleteUrl) {
                window.open(product.deleteUrl, '_blank');
            }
            
            products.splice(productIndex, 1);
            localStorage.setItem('products', JSON.stringify(products));
            renderProducts();
            showToast('Product deleted! (Finish resolving in new tab)');
        }
    };

    // Utils
    function showToast(message, isError = false) {
        toastElem.textContent = message;
        toastElem.style.background = isError ? 'var(--danger)' : '#10b981';
        toastElem.style.color = 'white';
        toastElem.className = 'toast show';
        
        setTimeout(() => {
            toastElem.className = 'toast';
        }, 3000);
    }
});
