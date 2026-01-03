<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8"%>
<%@ page import="java.util.List, in.ac.kletech.Product" %>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Products - My Shop</title>
    <link rel="stylesheet" href="style.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css">
    <script src="script.js" defer></script>
    <style>
        .product-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
            gap: 2rem;
        }
        .product-card {
            border: 1px solid var(--border-color);
            border-radius: 8px;
            padding: 1.5rem;
            text-align: center;
            background-color: #fff;
            box-shadow: 0 2px 4px rgba(0,0,0,0.05);
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        .product-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 6px 12px rgba(0,0,0,0.1);
        }
        .product-card h3 {
            margin-top: 0;
            color: var(--primary-color);
        }
        .product-price {
            font-size: 1.2rem;
            font-weight: 600;
            margin: 10px 0;
        }
    </style>
</head>
<body>
    <%@ include file="header.jsp" %>

    <div class="container">
        <h2><i class="fas fa-th-large"></i> Our Products</h2>

        <div class="search-bar">
            <input type="text" id="searchInput" placeholder="Search products...">
            <button id="searchBtn"><i class="fas fa-search"></i> Search</button>
            <select id="categoryFilter">
                <option value="">All Categories</option>
                <!-- Categories will be populated dynamically or statically -->
            </select>
        </div>

        <div class="product-grid">
            <%
                List<Product> products = (List<Product>) request.getAttribute("products");
                if (products != null && !products.isEmpty()) {
                    for (Product product : products) {
            %>
            <div class="product-card" data-name="<%= product.getName().toLowerCase() %>" data-category="<%= product.getCategory().toLowerCase() %>">
                <h3><%= product.getName() %></h3>
                <p class="product-price">$<%= String.format("%.2f", product.getPrice()) %></p>
                <p>Category: <%= product.getCategory() %></p>
                <form action="ProductServlet" method="post" class="add-to-cart-form">
                    <input type="hidden" name="productId" value="<%= product.getId() %>">
                    <button type="submit" class="btn btn-primary add-to-cart-btn"><i class="fas fa-cart-plus"></i> Add to Cart</button>
                </form>
            </div>
            <% } } else { %>
                <p>No products found in this category.</p>
            <% } %>
        </div>
    </div>

    <%@ include file="footer.jsp" %>
</body>
</html>