package in.ac.kletech;

import java.io.IOException;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

public class ProductServlet extends HttpServlet {
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        String category = request.getParameter("category");
        if (category != null) {
            // Store last visited category in cookie
            Cookie categoryCookie = new Cookie("lastCategory", category);
            categoryCookie.setMaxAge(60 * 60 * 24 * 30); // 30 days
            response.addCookie(categoryCookie);
        }

        List<Product> products = new ArrayList<>();
        try (Connection conn = DatabaseUtil.getConnection()) {
            String sql;
            if (category != null && !category.isEmpty()) {
                sql = "SELECT id, name, category, price FROM products WHERE category = ?";
                PreparedStatement stmt = conn.prepareStatement(sql);
                stmt.setString(1, category);
                ResultSet rs = stmt.executeQuery();
                while (rs.next()) {
                    products.add(new Product(rs.getInt("id"), rs.getString("name"),
                                           rs.getString("category"), rs.getDouble("price")));
                }
            } else {
                sql = "SELECT id, name, category, price FROM products";
                PreparedStatement stmt = conn.prepareStatement(sql);
                ResultSet rs = stmt.executeQuery();
                while (rs.next()) {
                    products.add(new Product(rs.getInt("id"), rs.getString("name"),
                                           rs.getString("category"), rs.getDouble("price")));
                }
            }
        } catch (SQLException e) {
            e.printStackTrace();
        }

        request.setAttribute("products", products);
        request.getRequestDispatcher("products.jsp").forward(request, response);
    }

    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        String productId = request.getParameter("productId");
        HttpSession session = request.getSession();
        Integer userId = (Integer) session.getAttribute("userId");

        if (userId == null) {
            response.sendRedirect("login.jsp");
            return;
        }

        try (Connection conn = DatabaseUtil.getConnection()) {
            String sql = "INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, 1) " +
                        "ON DUPLICATE KEY UPDATE quantity = quantity + 1";
            PreparedStatement stmt = conn.prepareStatement(sql);
            stmt.setInt(1, userId);
            stmt.setInt(2, Integer.parseInt(productId));
            stmt.executeUpdate();
        } catch (SQLException e) {
            e.printStackTrace();
        }

        response.sendRedirect("cart.jsp");
    }
}
