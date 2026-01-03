// script.js - Interactive features for the shopping cart app

document.addEventListener('DOMContentLoaded', function() {
    // Product search and filter functionality
    const searchInput = document.getElementById('searchInput');
    const searchBtn = document.getElementById('searchBtn');
    const categoryFilter = document.getElementById('categoryFilter');
    const productCards = document.querySelectorAll('.product-card');

    if (searchInput && searchBtn) {
        searchBtn.addEventListener('click', filterProducts);
        searchInput.addEventListener('keyup', filterProducts);
    }

    if (categoryFilter) {
        categoryFilter.addEventListener('change', filterProducts);
    }

    function filterProducts() {
        const searchTerm = searchInput ? searchInput.value.toLowerCase() : '';
        const selectedCategory = categoryFilter ? categoryFilter.value.toLowerCase() : '';

        productCards.forEach(card => {
            const name = card.getAttribute('data-name');
            const category = card.getAttribute('data-category');

            const matchesSearch = name.includes(searchTerm);
            const matchesCategory = selectedCategory === '' || category === selectedCategory;

            if (matchesSearch && matchesCategory) {
                card.style.display = 'block';
                card.style.animation = 'fadeIn 0.5s ease-out';
            } else {
                card.style.display = 'none';
            }
        });
    }

    // Cart quantity controls
    const quantityControls = document.querySelectorAll('.quantity-controls');

    quantityControls.forEach(control => {
        const decreaseBtn = control.querySelector('.decrease-btn');
        const increaseBtn = control.querySelector('.increase-btn');
        const quantityInput = control.querySelector('.quantity-input');
        const itemTotal = control.closest('tr').querySelector('.item-total');

        decreaseBtn.addEventListener('click', () => updateQuantity(quantityInput, -1, itemTotal));
        increaseBtn.addEventListener('click', () => updateQuantity(quantityInput, 1, itemTotal));
    });

    function updateQuantity(input, change, itemTotal) {
        let newQuantity = parseInt(input.value) + change;
        if (newQuantity < 1) newQuantity = 1;

        input.value = newQuantity;

        // Update item total (assuming price is in the previous td)
        const priceText = input.closest('tr').querySelector('td:nth-child(2)').textContent;
        const price = parseFloat(priceText.replace('$', ''));
        const newTotal = price * newQuantity;
        itemTotal.textContent = '$' + newTotal.toFixed(2);

        // Update grand total
        updateGrandTotal();

        // Here you would typically send an AJAX request to update the server-side cart
        // For now, we'll just update the UI
    }

    function updateGrandTotal() {
        const itemTotals = document.querySelectorAll('.item-total');
        let grandTotal = 0;

        itemTotals.forEach(total => {
            grandTotal += parseFloat(total.textContent.replace('$', ''));
        });

        const grandTotalElement = document.querySelector('.cart-total');
        if (grandTotalElement) {
            grandTotalElement.textContent = 'Grand Total: $' + grandTotal.toFixed(2);
        }
    }

    // Remove item from cart
    const removeBtns = document.querySelectorAll('.remove-btn');

    removeBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const row = this.closest('tr');
            const productId = row.getAttribute('data-product-id');

            // Confirm removal
            if (confirm('Are you sure you want to remove this item from your cart?')) {
                row.remove();
                updateGrandTotal();

                // Here you would send an AJAX request to remove the item from the server-side cart
                // For example: removeFromCart(productId);
            }
        });
    });

    // Add to cart feedback
    const addToCartForms = document.querySelectorAll('.add-to-cart-form');

    addToCartForms.forEach(form => {
        form.addEventListener('submit', function(e) {
            // Prevent default form submission for demo purposes
            // In a real app, you might want to allow the form to submit or handle via AJAX

            const button = this.querySelector('.add-to-cart-btn');
            const originalText = button.innerHTML;

            // Show feedback
            button.innerHTML = '<i class="fas fa-check"></i> Added!';
            button.style.backgroundColor = 'var(--success-color)';

            setTimeout(() => {
                button.innerHTML = originalText;
                button.style.backgroundColor = '';
            }, 2000);
        });
    });

    // Smooth scrolling for navigation links
    const navLinks = document.querySelectorAll('header nav a');

    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            // Only prevent default if it's an anchor link on the same page
            if (this.getAttribute('href').startsWith('#')) {
                e.preventDefault();
                const targetId = this.getAttribute('href').substring(1);
                const targetElement = document.getElementById(targetId);
                if (targetElement) {
                    targetElement.scrollIntoView({ behavior: 'smooth' });
                }
            }
        });
    });

    // Add some interactive effects
    const buttons = document.querySelectorAll('.btn');

    buttons.forEach(btn => {
        btn.addEventListener('mouseenter', function() {
            this.style.transform = 'scale(1.05)';
        });

        btn.addEventListener('mouseleave', function() {
            this.style.transform = '';
        });
    });

    // Initialize any dynamic content
    initializeDynamicContent();
});

function initializeDynamicContent() {
    // Populate category filter if empty
    const categoryFilter = document.getElementById('categoryFilter');
    if (categoryFilter && categoryFilter.options.length === 1) {
        // Get unique categories from product cards
        const categories = new Set();
        document.querySelectorAll('.product-card').forEach(card => {
            categories.add(card.getAttribute('data-category'));
        });

        categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category;
            option.textContent = category.charAt(0).toUpperCase() + category.slice(1);
            categoryFilter.appendChild(option);
        });
    }
}

// Utility function for AJAX requests (if needed for cart updates)
function sendAjaxRequest(url, method, data, callback) {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');

    xhr.onreadystatechange = function() {
        if (xhr.readyState === 4) {
            if (xhr.status === 200) {
                callback(null, xhr.responseText);
            } else {
                callback(xhr.status, xhr.responseText);
            }
        }
    };

    xhr.send(data);
}

// Example usage for updating cart quantity on server
function updateCartQuantity(productId, quantity) {
    const data = 'productId=' + encodeURIComponent(productId) + '&quantity=' + encodeURIComponent(quantity);
    sendAjaxRequest('CartServlet', 'POST', data, function(err, response) {
        if (err) {
            console.error('Error updating cart:', err);
        } else {
            console.log('Cart updated successfully');
        }
    });
}

// Example usage for removing item from cart
function removeFromCart(productId) {
    const data = 'action=remove&productId=' + encodeURIComponent(productId);
    sendAjaxRequest('CartServlet', 'POST', data, function(err, response) {
        if (err) {
            console.error('Error removing item:', err);
        } else {
            console.log('Item removed successfully');
        }
    });
}
