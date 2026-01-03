<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8"%>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Login</title>
    <link rel="stylesheet" href="style.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css">
</head>
<body>
    <div class="container" style="max-width: 400px; display: flex; justify-content: center; align-items: center; min-height: 60vh;">
        <div class="login-card">
            <h2><i class="fas fa-sign-in-alt"></i> Member Login</h2>

            <%
                String error = request.getParameter("error");
                if (error != null) {
                    String errorMessage = "1".equals(error) ? "Invalid username or password." : "A database error occurred. Please try again later.";
            %>
                <p class="error-message"><%= errorMessage %></p>
            <% } %>

            <form action="LoginServlet" method="post">
                <div class="form-group">
                    <label for="username"><i class="fas fa-user"></i> Username:</label>
                    <input type="text" id="username" name="username" required placeholder="Enter your username">
                </div>
                <div class="form-group">
                    <label for="password"><i class="fas fa-lock"></i> Password:</label>
                    <input type="password" id="password" name="password" required placeholder="Enter your password">
                </div>
                <button type="submit" class="btn btn-primary"><i class="fas fa-sign-in-alt"></i> Login</button>
            </form>
        </div>
    </div>
</body>
</html>
