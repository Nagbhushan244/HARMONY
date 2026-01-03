<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8"%>
<%@ page import="java.util.List, in.ac.kletech.CartItem" %>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Shopping Cart - My Shop</title>
    <link rel="stylesheet" href="style.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css">
    <script src="script.js" defer></script>
    <style>
        .cart-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
        }
        .cart-table th, .cart-table td {
            border: 1px solid var(--border-color);
            padding: 12px;
            text-align: left;
        }
        .cart-table th {
            background-color: var(--primary-color);
            color: var(--light-text);
        }
        .cart-total {
            margin-top: 20px;
            text-align: right;
            font-size: 1.5rem;
            font-weight: 600;
        }
        .cart-actions {
            margin-top: 20px;
            display: flex;
            justify-content: space-between;
        }
    </style>
</head>
<body>
    <%@ include file="header.jsp" %>

    <div class="container">
        <h2><i class="fas fa-shopping-cart"></i> Your Shopping Cart</h2>
        <% 
            List<CartItem> cartItems = (List<CartItem>) request.getAttribute("cartItems");
            if (cartItems == null || cartItems.isEmpty()) {
        %>
            <p>Your cart is empty.</p>
        <% } else { 
            double grandTotal = 0;
        %>
            <table class="cart-table">
                <thead>
                    <tr>
                        <th>Product</th>
                        <th>Price</th>
                        <th>Quantity</th>
                        <th>Total</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                <% for (CartItem item : cartItems) {
                    grandTotal += item.getTotal();
                %>
                    <tr data-product-id="<%= item.getProductId() %>">
                        <td><%= item.getProductName() %></td>
                        <td>$<%= String.format("%.2f", item.getPrice()) %></td>
                        <td>
                            <div class="quantity-controls">
                                <button class="quantity-btn decrease-btn">-</button>
                                <input type="number" class="quantity-input" value="<%= item.getQuantity() %>" min="1" readonly>
                                <button class="quantity-btn increase-btn">+</button>
                            </div>
                        </td>
                        <td class="item-total">$<%= String.format("%.2f", item.getTotal()) %></td>
                        <td><button class="btn btn-danger remove-btn"><i class="fas fa-trash"></i> Remove</button></td>
                    </tr>
                <% } %>
                </tbody>
            </table>
            <div class="cart-total">Grand Total: $<%= String.format("%.2f", grandTotal) %></div>
        <% } %>
    </div>

    <%@ include file="footer.jsp" %>
</body>
</html>