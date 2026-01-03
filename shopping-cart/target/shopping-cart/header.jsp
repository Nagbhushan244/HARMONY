<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8"%>
<header>
    <div class="logo">
        <a href="ProductServlet"><i class="fas fa-store"></i> My Shop</a>
    </div>
    <nav>
        <a href="ProductServlet" class="<%= request.getRequestURI().contains("products") ? "active" : "" %>"><i class="fas fa-th-large"></i> Products</a>
        <a href="CartServlet" class="<%= request.getRequestURI().contains("cart") ? "active" : "" %>"><i class="fas fa-shopping-cart"></i> View Cart</a>
        <% if (session.getAttribute("username") != null) { %>
            <span>Welcome, <%= session.getAttribute("username") %>!</span>
            <a href="LogoutServlet"><i class="fas fa-sign-out-alt"></i> Logout</a>
        <% } else { %>
            <a href="login.jsp" class="<%= request.getRequestURI().contains("login") ? "active" : "" %>"><i class="fas fa-sign-in-alt"></i> Login</a>
        <% } %>
    </nav>
</header>
